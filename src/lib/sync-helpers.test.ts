import { describe, expect, it } from 'vitest';

import type { LocalData, PendingChange } from '@/lib/guest-migration';
import type { MoneyEntry, MoneyNote, TextNote } from '@/types/finance';
import {
  buildSyncBatch,
  getSyncRetryDelayMs,
  reconcileRemoteWithPending,
} from './sync-helpers';

const makeNote = (id: string, title: string, updatedAt: string): MoneyNote => ({
  id,
  userId: 'user-1',
  title,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt,
});

const makeEntry = (id: string, noteId: string, title: string, updatedAt: string): MoneyEntry => ({
  id,
  userId: 'user-1',
  noteId,
  title,
  amountPaise: 10000,
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt,
});

describe('sync helpers', () => {
  it('deduplicates local changes and skips stale writes or missing server deletes', () => {
    const remoteNotes = [
      makeNote('n-stale', 'Server Newer', '2026-01-05T00:00:00.000Z'),
      makeNote('n-del', 'To Delete', '2026-01-01T00:00:00.000Z'),
    ];
    const remoteEntries = [
      makeEntry('e-win', 'n-new', 'Old Server', '2026-01-01T00:00:00.000Z'),
    ];

    const changes: PendingChange[] = [
      { id: 'c1', kind: 'upsert-note', note: makeNote('n-new', 'First Draft', '2026-01-02T00:00:00.000Z') },
      { id: 'c2', kind: 'upsert-note', note: makeNote('n-new', 'Final Title', '2026-01-03T00:00:00.000Z') },
      { id: 'c3', kind: 'upsert-note', note: makeNote('n-stale', 'Older Local', '2026-01-04T00:00:00.000Z') },
      { id: 'c4', kind: 'delete-note', noteId: 'n-del', deletedAt: '2026-01-03T00:00:00.000Z' },
      { id: 'c5', kind: 'delete-note', noteId: 'n-never-synced', deletedAt: '2026-01-03T00:00:00.000Z' },
      { id: 'c6', kind: 'upsert-entry', entry: makeEntry('e-win', 'n-new', 'Updated Local', '2026-01-02T00:00:00.000Z') },
      { id: 'c7', kind: 'upsert-entry', entry: makeEntry('e-orphan', 'n-del', 'Orphan', '2026-01-02T00:00:00.000Z') },
    ];

    const batch = buildSyncBatch(changes, remoteNotes, remoteEntries);

    expect(batch.notesToUpsert.map((n) => n.title)).toEqual(['Final Title']);
    expect(batch.noteIdsToDelete).toEqual(['n-del']);
    expect(batch.entriesToUpsert.map((e) => e.id)).toEqual(['e-win']);
    expect(batch.entryIdsToDelete).toEqual([]);
  });

  it('preserves in-flight local edits when reconciling remote data', () => {
    const syncedNote = makeNote('n-1', 'Synced', '2026-01-01T00:00:00.000Z');
    const inFlightNote = makeNote('n-2', 'Edited While Syncing', '2026-01-02T00:00:00.000Z');
    const remoteData = {
      notes: [syncedNote],
      entries: [],
    };
    const latestData: LocalData = {
      notes: [syncedNote, inFlightNote],
      entries: [],
      changes: [
        { id: 'c-synced', kind: 'upsert-note', note: syncedNote },
        { id: 'c-inflight', kind: 'upsert-note', note: inFlightNote },
      ],
    };

    const reconciled = reconcileRemoteWithPending(
      remoteData,
      latestData,
      new Set(['c-synced']),
      '2026-01-02T00:05:00.000Z',
    );

    expect(reconciled.notes.map((n) => n.id)).toEqual(['n-1', 'n-2']);
    expect(reconciled.changes.map((c) => c.id)).toEqual(['c-inflight']);
    expect(reconciled.lastSyncedAt).toBe('2026-01-02T00:05:00.000Z');
  });

  it('caps exponential retry backoff safely', () => {
    expect(getSyncRetryDelayMs(0)).toBe(10_000);
    expect(getSyncRetryDelayMs(1)).toBe(30_000);
    expect(getSyncRetryDelayMs(2)).toBe(60_000);
    expect(getSyncRetryDelayMs(3)).toBe(300_000);
    expect(getSyncRetryDelayMs(10)).toBe(300_000);
  });

  it('batches text note upserts and deletes cleanly', () => {
    const makeText = (id: string, title: string, updatedAt: string): TextNote => ({
      id,
      userId: 'user-1',
      title,
      content: 'Body',
      contentFormat: 'plain',
      tags: [],
      isPinned: false,
      isArchived: false,
      wordCount: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt,
    });
    const remoteText = [makeText('tn-del', 'Old', '2026-01-01T00:00:00.000Z')];
    const batch = buildSyncBatch(
      [
        { id: 't1', kind: 'upsert-text-note', textNote: makeText('tn-new', 'Fresh', '2026-01-02T00:00:00.000Z') },
        { id: 't2', kind: 'delete-text-note', textNoteId: 'tn-del', deletedAt: '2026-01-03T00:00:00.000Z' },
      ],
      [],
      [],
      remoteText,
    );

    expect(batch.textNotesToUpsert.map((n) => n.title)).toEqual(['Fresh']);
    expect(batch.textNoteIdsToDelete).toEqual(['tn-del']);
  });

  it('preserves deterministic createdAt ordering across sync reconciliation when remote rows shift', () => {
    const first = { ...makeNote('n-b', 'First', '2026-01-05T00:00:00.000Z'), createdAt: '2026-01-01T00:00:00.000Z' };
    const second = { ...makeNote('n-a', 'Second', '2026-01-01T00:00:00.000Z'), createdAt: '2026-01-02T00:00:00.000Z' };
    // Simulate Postgres returning rows in heap/updated order (newer first? no, shifted order)
    const reconciled = reconcileRemoteWithPending(
      { notes: [first, second], entries: [], textNotes: [] },
      { notes: [], entries: [], textNotes: [], changes: [] },
      new Set(),
      '2026-01-05T00:05:00.000Z',
    );
    expect(reconciled.notes.map((n) => n.id)).toEqual(['n-a', 'n-b']);
  });
});
