import type { TextNote, TextNoteFilter, TextNoteSortOption } from '../types/finance';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 200));
}

export function extractNotePreview(content: string, maxLength = 140): string {
  const collapsed = content.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, maxLength - 1).trimEnd()}…`;
}

export function getDisplayNoteTitle(note: Pick<TextNote, 'title' | 'content'>): string {
  const trimmedTitle = note.title.trim();
  if (trimmedTitle) return trimmedTitle;
  const firstLine = note.content
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) return 'Untitled note';
  return firstLine.length > 48 ? `${firstLine.slice(0, 47).trimEnd()}…` : firstLine;
}

export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .slice(0, 24)
    .toLowerCase();
}

export function getAllNoteTags(notes: TextNote[], includeArchived = false): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const note of notes) {
    if (!includeArchived && note.isArchived) continue;
    for (const tag of note.tags) {
      const normalized = normalizeTag(tag);
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function filterAndSortTextNotes(
  notes: TextNote[],
  options: {
    query?: string;
    tag?: string | null;
    filter?: TextNoteFilter;
    sort?: TextNoteSortOption;
  } = {},
): TextNote[] {
  const { query = '', tag = null, filter = 'all', sort = 'created' } = options;
  const lowerQuery = query.trim().toLowerCase();
  const normalizedTag = tag ? normalizeTag(tag) : null;

  const filtered = notes.filter((note) => {
    if (filter === 'archived') {
      if (!note.isArchived) return false;
    } else if (filter === 'pinned') {
      if (note.isArchived || !note.isPinned) return false;
    } else if (note.isArchived) {
      return false;
    }

    if (normalizedTag) {
      const hasTag = note.tags.some((item) => normalizeTag(item) === normalizedTag);
      if (!hasTag) return false;
    }

    if (lowerQuery) {
      const cleanQuery = lowerQuery.startsWith('#') ? lowerQuery.slice(1) : lowerQuery;
      const inTitle = note.title.toLowerCase().includes(lowerQuery);
      const inContent = note.content.toLowerCase().includes(lowerQuery);
      const inTags = note.tags.some((item) => item.toLowerCase().includes(cleanQuery));
      if (!inTitle && !inContent && !inTags) return false;
    }

    return true;
  });

  const compareCreated = (a: TextNote, b: TextNote) =>
    (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
    a.id.localeCompare(b.id);

  return [...filtered].sort((a, b) => {
    if (filter === 'all' && a.isPinned !== b.isPinned) {
      return a.isPinned ? -1 : 1;
    }

    switch (sort) {
      case 'title':
        return getDisplayNoteTitle(a).localeCompare(getDisplayNoteTitle(b)) || compareCreated(a, b);
      case 'updated':
        return (
          (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0) ||
          compareCreated(a, b)
        );
      case 'words':
        return b.wordCount - a.wordCount || compareCreated(a, b);
      case 'created':
      default:
        return compareCreated(a, b);
    }
  });
}

export function formatRelativeNoteTime(iso: string, nowMs = Date.now()): string {
  const parsedMs = Date.parse(iso);
  if (Number.isNaN(parsedMs)) return '';
  const diffSec = Math.max(0, Math.floor((nowMs - parsedMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(parsedMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: new Date(parsedMs).getFullYear() !== new Date(nowMs).getFullYear() ? 'numeric' : undefined,
  });
}

export function formatTextNoteForShare(note: TextNote): string {
  const title = note.title.trim();
  const content = note.content.trim();
  const tagLine = note.tags.length > 0 ? note.tags.map((t) => `#${normalizeTag(t)}`).join(' ') : '';
  return [title, content, tagLine].filter(Boolean).join('\n\n') || 'Empty note';
}
