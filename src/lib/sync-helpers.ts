import type { LocalData, PendingChange } from '@/lib/guest-migration';
import type { MoneyEntry, MoneyNote, TextNote } from '@/types/finance';

export interface SyncBatch {
  notesToUpsert: MoneyNote[];
  entriesToUpsert: MoneyEntry[];
  textNotesToUpsert: TextNote[];
  entryIdsToDelete: string[];
  noteIdsToDelete: string[];
  textNoteIdsToDelete: string[];
}

const RETRY_DELAYS_MS = [10_000, 30_000, 60_000, 300_000];

export function getSyncRetryDelayMs(attempt: number): number {
  const index = Math.max(0, Math.min(attempt, RETRY_DELAYS_MS.length - 1));
  return RETRY_DELAYS_MS[index];
}

/**
 * Deduplicates queued local changes per entity and filters against server timestamps
 * so only winning upserts and existing-server deletes are sent in batched requests.
 */
export function buildSyncBatch(
  changes: PendingChange[],
  remoteNotes: MoneyNote[],
  remoteEntries: MoneyEntry[],
  remoteTextNotes: TextNote[] = [],
): SyncBatch {
  const remoteNoteMap = new Map(remoteNotes.map((note) => [note.id, note]));
  const remoteEntryMap = new Map(remoteEntries.map((entry) => [entry.id, entry]));
  const remoteTextNoteMap = new Map(remoteTextNotes.map((note) => [note.id, note]));
  const latestChanges = new Map<string, PendingChange>();

  for (const change of changes) {
    if (change.kind === 'upsert-text-note') {
      latestChanges.set(`text-note:${change.textNote.id}`, change);
    } else if (change.kind === 'delete-text-note') {
      latestChanges.set(`text-note:${change.textNoteId}`, change);
    } else if ('note' in change) {
      latestChanges.set(`note:${change.note.id}`, change);
    } else if ('noteId' in change) {
      latestChanges.set(`note:${change.noteId}`, change);
    } else if ('entry' in change) {
      latestChanges.set(`entry:${change.entry.id}`, change);
    } else {
      latestChanges.set(`entry:${change.entryId}`, change);
    }
  }

  const deletedNoteIds = new Set<string>();
  const noteIdsToDelete: string[] = [];
  const notesToUpsert: MoneyNote[] = [];
  const entryIdsToDelete: string[] = [];
  const entriesToUpsert: MoneyEntry[] = [];
  const textNotesToUpsert: TextNote[] = [];
  const textNoteIdsToDelete: string[] = [];

  for (const change of latestChanges.values()) {
    if (change.kind === 'delete-note') {
      deletedNoteIds.add(change.noteId);
      const serverNote = remoteNoteMap.get(change.noteId);
      if (serverNote && change.deletedAt >= serverNote.updatedAt) {
        noteIdsToDelete.push(change.noteId);
      }
    }
  }

  for (const change of latestChanges.values()) {
    if (change.kind === 'upsert-note') {
      const serverNote = remoteNoteMap.get(change.note.id);
      if (!serverNote || change.note.updatedAt >= serverNote.updatedAt) {
        notesToUpsert.push(change.note);
      }
    } else if (change.kind === 'delete-entry') {
      const serverEntry = remoteEntryMap.get(change.entryId);
      if (serverEntry && change.deletedAt >= serverEntry.updatedAt) {
        entryIdsToDelete.push(change.entryId);
      }
    } else if (change.kind === 'upsert-entry') {
      if (deletedNoteIds.has(change.entry.noteId)) continue;
      const serverEntry = remoteEntryMap.get(change.entry.id);
      if (!serverEntry || change.entry.updatedAt >= serverEntry.updatedAt) {
        entriesToUpsert.push(change.entry);
      }
    } else if (change.kind === 'upsert-text-note') {
      const serverTextNote = remoteTextNoteMap.get(change.textNote.id);
      if (!serverTextNote || change.textNote.updatedAt >= serverTextNote.updatedAt) {
        textNotesToUpsert.push(change.textNote);
      }
    } else if (change.kind === 'delete-text-note') {
      const serverTextNote = remoteTextNoteMap.get(change.textNoteId);
      if (serverTextNote && change.deletedAt >= serverTextNote.updatedAt) {
        textNoteIdsToDelete.push(change.textNoteId);
      }
    }
  }

  return {
    notesToUpsert,
    entriesToUpsert,
    textNotesToUpsert,
    entryIdsToDelete,
    noteIdsToDelete,
    textNoteIdsToDelete,
  };
}

/**
 * Merges fresh remote data with any local edits made while the sync request was in flight.
 */
export function reconcileRemoteWithPending(
  remoteData: { notes: MoneyNote[]; entries: MoneyEntry[]; textNotes?: TextNote[] },
  latestData: LocalData,
  syncedChangeIds: Set<string>,
  syncedAt = new Date().toISOString(),
): LocalData {
  const remainingChanges = latestData.changes.filter((change) => !syncedChangeIds.has(change.id));
  const pendingNoteIds = new Set<string>();
  const pendingEntryIds = new Set<string>();
  const pendingTextNoteIds = new Set<string>();
  const deletedNoteIds = new Set<string>();
  const deletedEntryIds = new Set<string>();
  const deletedTextNoteIds = new Set<string>();

  for (const change of remainingChanges) {
    if (change.kind === 'upsert-text-note') {
      pendingTextNoteIds.add(change.textNote.id);
    } else if (change.kind === 'delete-text-note') {
      pendingTextNoteIds.add(change.textNoteId);
      deletedTextNoteIds.add(change.textNoteId);
    } else if ('note' in change) {
      pendingNoteIds.add(change.note.id);
    } else if ('noteId' in change) {
      pendingNoteIds.add(change.noteId);
      deletedNoteIds.add(change.noteId);
    } else if ('entry' in change) {
      pendingEntryIds.add(change.entry.id);
    } else {
      pendingEntryIds.add(change.entryId);
      deletedEntryIds.add(change.entryId);
    }
  }

  const noteMap = new Map(remoteData.notes.map((note) => [note.id, note]));
  const entryMap = new Map(remoteData.entries.map((entry) => [entry.id, entry]));
  const textNoteMap = new Map((remoteData.textNotes ?? []).map((note) => [note.id, note]));

  for (const note of latestData.notes) {
    if (pendingNoteIds.has(note.id)) noteMap.set(note.id, note);
  }
  for (const entry of latestData.entries) {
    if (pendingEntryIds.has(entry.id)) entryMap.set(entry.id, entry);
  }
  for (const textNote of latestData.textNotes ?? []) {
    if (pendingTextNoteIds.has(textNote.id)) textNoteMap.set(textNote.id, textNote);
  }
  for (const noteId of deletedNoteIds) noteMap.delete(noteId);
  for (const entryId of deletedEntryIds) entryMap.delete(entryId);
  for (const textNoteId of deletedTextNoteIds) textNoteMap.delete(textNoteId);

  const sortByCreatedDesc = <T extends { id: string; createdAt: string }>(items: T[]): T[] =>
    items.sort(
      (a, b) =>
        (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
        a.id.localeCompare(b.id),
    );

  return {
    notes: sortByCreatedDesc([...noteMap.values()]),
    entries: sortByCreatedDesc([...entryMap.values()]),
    textNotes: sortByCreatedDesc([...textNoteMap.values()]),
    changes: remainingChanges,
    lastSyncedAt: syncedAt,
  };
}
