import { describe, expect, it } from 'vitest';

import type { MoneyEntry, MoneyNote, TextNote } from '@/types/finance';
import { emptyLocalData, mergeGuestDataIntoAccount } from './guest-migration';

const makeTextNote = (id: string, userId: string, title: string): TextNote => ({
  id,
  userId,
  title,
  content: 'Sample note content',
  contentFormat: 'plain',
  tags: ['general'],
  isPinned: false,
  isArchived: false,
  wordCount: 3,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const makeNote = (id: string, userId: string, title: string): MoneyNote => ({
  id,
  userId,
  title,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

const makeEntry = (id: string, userId: string, noteId: string, title: string): MoneyEntry => ({
  id,
  userId,
  noteId,
  title,
  amountPaise: 50000,
  status: 'PENDING',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

describe('mergeGuestDataIntoAccount', () => {
  it('returns existing account data unchanged when guest data is empty', () => {
    const existing = {
      notes: [makeNote('n-1', 'user-1', 'Cloud Note')],
      entries: [],
      changes: [],
      lastSyncedAt: '2026-01-02T00:00:00.000Z',
    };

    expect(mergeGuestDataIntoAccount(emptyLocalData(), existing, 'user-1')).toBe(existing);
  });

  it('re-stamps guest records with target userId and queues sync upserts without overwriting cloud items', () => {
    const guestData = {
      notes: [makeNote('guest-note', 'guest', 'Local Trip')],
      entries: [makeEntry('guest-entry', 'guest', 'guest-note', 'Cab')],
      textNotes: [makeTextNote('guest-text', 'guest', 'Quick Idea')],
      changes: [],
    };
    const accountData = {
      notes: [makeNote('cloud-note', 'user-123', 'Cloud Rent')],
      entries: [makeEntry('cloud-entry', 'user-123', 'cloud-note', 'Rent')],
      textNotes: [makeTextNote('cloud-text', 'user-123', 'Cloud Journal')],
      changes: [],
      lastSyncedAt: '2026-01-02T00:00:00.000Z',
    };

    const merged = mergeGuestDataIntoAccount(guestData, accountData, 'user-123');

    expect(merged.notes.map((n) => ({ id: n.id, userId: n.userId }))).toEqual([
      { id: 'cloud-note', userId: 'user-123' },
      { id: 'guest-note', userId: 'user-123' },
    ]);
    expect(merged.entries.map((e) => ({ id: e.id, userId: e.userId }))).toEqual([
      { id: 'cloud-entry', userId: 'user-123' },
      { id: 'guest-entry', userId: 'user-123' },
    ]);
    expect((merged.textNotes ?? []).map((t) => ({ id: t.id, userId: t.userId }))).toEqual([
      { id: 'cloud-text', userId: 'user-123' },
      { id: 'guest-text', userId: 'user-123' },
    ]);
    expect(merged.changes).toHaveLength(3);
    expect(merged.changes.map((c) => c.kind)).toEqual([
      'upsert-note',
      'upsert-entry',
      'upsert-text-note',
    ]);
    expect(merged.lastSyncedAt).toBe('2026-01-02T00:00:00.000Z');
  });
});
