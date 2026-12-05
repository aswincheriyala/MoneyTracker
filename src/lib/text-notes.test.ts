import { describe, expect, it } from 'vitest';

import type { TextNote } from '../types/finance';
import {
  countWords,
  estimateReadMinutes,
  extractNotePreview,
  filterAndSortTextNotes,
  formatTextNoteForShare,
  getAllNoteTags,
  getDisplayNoteTitle,
  normalizeTag,
} from './text-notes';

const baseNote: TextNote = {
  id: 'tn-1',
  userId: 'user-1',
  title: 'Product Ideas',
  content: 'Offline first sync and clean typography across screens.',
  contentFormat: 'plain',
  tags: ['work', 'roadmap'],
  isPinned: false,
  isArchived: false,
  colorKey: 'default',
  wordCount: 8,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
};

describe('text note helpers', () => {
  it('counts words, reading time, and clean previews', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('   hello   world \n new line ')).toBe(4);
    expect(estimateReadMinutes(0)).toBe(0);
    expect(estimateReadMinutes(120)).toBe(1);
    expect(estimateReadMinutes(450)).toBe(3);
    expect(extractNotePreview('Line one\n\nLine   two', 50)).toBe('Line one Line two');
  });

  it('derives fallback titles cleanly and normalizes tags', () => {
    expect(getDisplayNoteTitle({ title: '', content: '\nFirst thought\nSecond line' })).toBe(
      'First thought',
    );
    expect(getDisplayNoteTitle({ title: '', content: '   ' })).toBe('Untitled note');
    expect(normalizeTag('  #Trip Plan  ')).toBe('trip-plan');
  });

  it('filters, searches, pins, and aggregates tags cleanly', () => {
    const notes: TextNote[] = [
      baseNote,
      {
        ...baseNote,
        id: 'tn-2',
        title: 'Packing List',
        content: 'Charger, passport, sunglasses',
        tags: ['travel', 'work'],
        isPinned: true,
        wordCount: 3,
        updatedAt: '2026-01-01T12:00:00.000Z',
      },
      {
        ...baseNote,
        id: 'tn-3',
        title: 'Old Draft',
        content: 'Archived thoughts',
        tags: ['archive-only'],
        isArchived: true,
        wordCount: 2,
        updatedAt: '2026-01-05T12:00:00.000Z',
      },
    ];

    expect(filterAndSortTextNotes(notes).map((n) => n.id)).toEqual(['tn-2', 'tn-1']);
    expect(filterAndSortTextNotes(notes, { filter: 'pinned' }).map((n) => n.id)).toEqual(['tn-2']);
    expect(filterAndSortTextNotes(notes, { filter: 'archived' }).map((n) => n.id)).toEqual(['tn-3']);
    expect(filterAndSortTextNotes(notes, { query: '#travel' }).map((n) => n.id)).toEqual(['tn-2']);
    expect(filterAndSortTextNotes(notes, { sort: 'words' }).map((n) => n.id)).toEqual(['tn-2', 'tn-1']);
    expect(getAllNoteTags(notes)).toEqual([
      { tag: 'work', count: 2 },
      { tag: 'roadmap', count: 1 },
      { tag: 'travel', count: 1 },
    ]);
  });

  it('formats share output with title, body, and hashtags', () => {
    expect(formatTextNoteForShare(baseNote)).toBe(
      'Product Ideas\n\nOffline first sync and clean typography across screens.\n\n#work #roadmap',
    );
  });

  it('maintains createdAt order by default even after editing an older note', () => {
    const olderEdited: TextNote = {
      ...baseNote,
      id: 'tn-older',
      title: 'Older Note',
      createdAt: '2026-01-01T09:00:00.000Z',
      updatedAt: '2026-01-10T15:00:00.000Z',
    };
    const newerUnedited: TextNote = {
      ...baseNote,
      id: 'tn-newer',
      title: 'Newer Note',
      createdAt: '2026-01-02T09:00:00.000Z',
      updatedAt: '2026-01-02T09:00:00.000Z',
    };

    expect(filterAndSortTextNotes([olderEdited, newerUnedited]).map((n) => n.id)).toEqual([
      'tn-newer',
      'tn-older',
    ]);
    expect(
      filterAndSortTextNotes([olderEdited, newerUnedited], { sort: 'updated' }).map((n) => n.id),
    ).toEqual(['tn-older', 'tn-newer']);
  });
});
