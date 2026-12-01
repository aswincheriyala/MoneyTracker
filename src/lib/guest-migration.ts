import { MoneyEntry, MoneyNote } from '@/types/finance';

export type PendingChange =
  | { id: string; kind: 'upsert-note'; note: MoneyNote }
  | { id: string; kind: 'delete-note'; noteId: string; deletedAt: string }
  | { id: string; kind: 'upsert-entry'; entry: MoneyEntry }
  | { id: string; kind: 'delete-entry'; entryId: string; deletedAt: string };

export type LocalData = {
  notes: MoneyNote[];
  entries: MoneyEntry[];
  changes: PendingChange[];
  lastSyncedAt?: string;
};

export const emptyLocalData = (): LocalData => ({ notes: [], entries: [], changes: [] });

export function makeUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

/**
 * Merges local guest notes and entries into a signed-in user's LocalData cache,
 * re-stamping ownership to `targetUserId` and queuing upserts for cloud sync.
 */
export function mergeGuestDataIntoAccount(
  guestData: LocalData,
  accountData: LocalData,
  targetUserId: string,
): LocalData {
  if (guestData.notes.length === 0 && guestData.entries.length === 0) {
    return accountData;
  }

  const noteMap = new Map(accountData.notes.map((note) => [note.id, note]));
  const entryMap = new Map(accountData.entries.map((entry) => [entry.id, entry]));
  const migratedChanges: PendingChange[] = [];

  for (const guestNote of guestData.notes) {
    const ownedNote: MoneyNote = { ...guestNote, userId: targetUserId };
    if (!noteMap.has(ownedNote.id)) {
      noteMap.set(ownedNote.id, ownedNote);
      migratedChanges.push({ id: makeUuid(), kind: 'upsert-note', note: ownedNote });
    }
  }

  for (const guestEntry of guestData.entries) {
    const ownedEntry: MoneyEntry = { ...guestEntry, userId: targetUserId };
    if (!entryMap.has(ownedEntry.id)) {
      entryMap.set(ownedEntry.id, ownedEntry);
      migratedChanges.push({ id: makeUuid(), kind: 'upsert-entry', entry: ownedEntry });
    }
  }

  return {
    notes: [...noteMap.values()],
    entries: [...entryMap.values()],
    changes: [...accountData.changes, ...migratedChanges],
    lastSyncedAt: accountData.lastSyncedAt,
  };
}
