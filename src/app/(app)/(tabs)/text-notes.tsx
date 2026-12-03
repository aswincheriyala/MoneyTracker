import { SyncLoader } from '@/components/sync-loader';
import { TextNoteCard } from '@/components/text-note-card';
import { UserAvatar } from '@/components/user-avatar';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { filterAndSortTextNotes, getAllNoteTags } from '@/lib/text-notes';
import { TextNote, TextNoteFilter, TextNoteSortOption } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SORT_CYCLE: { value: TextNoteSortOption; label: string }[] = [
  { value: 'updated', label: 'Recent' },
  { value: 'title', label: 'A–Z' },
  { value: 'words', label: 'Longest' },
  { value: 'created', label: 'Created' },
];

export default function TextNotesScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {
    user,
    textNotes,
    initialSyncing,
    updateTextNote,
    deleteTextNote,
    deleteTextNotes,
    cloneTextNote,
  } = useAppData();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<TextNoteFilter>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortIndex, setSortIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [isDeletingSelected, setDeletingSelected] = useState(false);
  const searchInputRef = useRef<TextInput>(null);

  const currentSort = SORT_CYCLE[sortIndex];
  const selectionMode = selectedIds.size > 0;
  const trimmedQuery = query.trim();
  const hasSearchOrTag = trimmedQuery.length > 0 || selectedTag !== null;

  const activeNotesCount = useMemo(
    () => textNotes.filter((note) => !note.isArchived).length,
    [textNotes],
  );
  const pinnedNotesCount = useMemo(
    () => textNotes.filter((note) => !note.isArchived && note.isPinned).length,
    [textNotes],
  );
  const archivedNotesCount = useMemo(
    () => textNotes.filter((note) => note.isArchived).length,
    [textNotes],
  );
  const totalWords = useMemo(
    () => textNotes.filter((n) => !n.isArchived).reduce((acc, n) => acc + n.wordCount, 0),
    [textNotes],
  );

  const availableTags = useMemo(
    () => getAllNoteTags(textNotes, filter === 'archived'),
    [filter, textNotes],
  );

  const visibleNotes = useMemo(
    () =>
      filterAndSortTextNotes(textNotes, {
        query,
        tag: selectedTag,
        filter,
        sort: currentSort.value,
      }),
    [currentSort.value, filter, query, selectedTag, textNotes],
  );

  const avatarInitial = useMemo(() => {
    if (user?.isGuest) return 'C';
    const trimmed = user?.displayName?.trim();
    return trimmed ? trimmed[0].toUpperCase() : 'C';
  }, [user?.displayName, user?.isGuest]);

  const handleCreateNote = useCallback(() => {
    router.push({ pathname: '/(app)/write/[id]', params: { id: 'new' } });
  }, []);

  const toggleSelection = useCallback((noteId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  }, []);

  const startSelection = useCallback((noteId: string) => {
    setSelectedIds((prev) => new Set(prev).add(noteId));
  }, []);

  const handleSelectAll = useCallback(() => {
    if (selectedIds.size === visibleNotes.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleNotes.map((n) => n.id)));
    }
  }, [selectedIds.size, visibleNotes]);

  const handleNotePress = useCallback(
    (note: TextNote) => {
      if (selectionMode) {
        toggleSelection(note.id);
        return;
      }
      router.push({ pathname: '/(app)/write/[id]', params: { id: note.id } });
    },
    [selectionMode, toggleSelection],
  );

  const handleTogglePin = useCallback(
    async (note: TextNote) => {
      try {
        await updateTextNote(note.id, { isPinned: !note.isPinned });
      } catch (error) {
        Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
      }
    },
    [updateTextNote],
  );

  const handleDuplicate = useCallback(
    async (noteId: string) => {
      try {
        const copy = await cloneTextNote(noteId);
        router.push({ pathname: '/(app)/write/[id]', params: { id: copy.id } });
      } catch (error) {
        Alert.alert('Duplicate failed', error instanceof Error ? error.message : 'Unknown error');
      }
    },
    [cloneTextNote],
  );

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      Alert.alert('Delete note?', 'This note will be permanently removed.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteTextNote(noteId);
            } catch (error) {
              Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
            }
          },
        },
      ]);
    },
    [deleteTextNote],
  );

  const handleDeleteSelected = useCallback(() => {
    const ids = [...selectedIds];
    if (ids.length === 0 || isDeletingSelected) return;
    const label = ids.length === 1 ? '1 note' : `${ids.length} notes`;
    Alert.alert('Delete selected?', `Delete ${label} permanently?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingSelected(true);
          try {
            await deleteTextNotes(ids);
            setSelectedIds(new Set());
          } catch (error) {
            Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
          } finally {
            setDeletingSelected(false);
          }
        },
      },
    ]);
  }, [deleteTextNotes, isDeletingSelected, selectedIds]);

  const handleArchiveSelected = useCallback(async () => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    const shouldArchive = filter !== 'archived';
    try {
      await Promise.all(ids.map((id) => updateTextNote(id, { isArchived: shouldArchive })));
      setSelectedIds(new Set());
    } catch (error) {
      Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
    }
  }, [filter, selectedIds, updateTextNote]);

  const renderNote = useCallback(
    ({ item }: { item: TextNote }) => (
      <TextNoteCard
        note={item}
        onPress={() => handleNotePress(item)}
        onLongPress={() => startSelection(item.id)}
        onTogglePin={() => void handleTogglePin(item)}
        onDuplicate={() => void handleDuplicate(item.id)}
        onDelete={() => handleDeleteNote(item.id)}
        selected={selectedIds.has(item.id)}
        selectionMode={selectionMode}
      />
    ),
    [
      handleDeleteNote,
      handleDuplicate,
      handleNotePress,
      handleTogglePin,
      selectedIds,
      selectionMode,
      startSelection,
    ],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={visibleNotes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        renderItem={renderNote}
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerContent}>
                <Text style={styles.eyebrow}>
                  {user?.isGuest ? 'LOCAL NOTEBOOK' : 'CLOUD NOTES'}
                </Text>
                <Text style={styles.title}>Notes</Text>
              </View>

              <Pressable
                style={({ pressed }) => [pressed && styles.pressed]}
                onPress={() => router.push('/(app)/profile')}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
              >
                <UserAvatar
                  uri={user?.isGuest ? undefined : user?.avatarUrl}
                  fallbackText={avatarInitial}
                  size={38}
                />
              </Pressable>
            </View>

            {/* Quick Summary Strip */}
            {activeNotesCount > 0 && (
              <View style={styles.summaryStrip}>
                <View style={styles.summaryBlock}>
                  <Text style={styles.summaryLabel}>NOTES</Text>
                  <Text style={styles.summaryValue}>{activeNotesCount}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryBlock}>
                  <Text style={styles.summaryLabel}>PINNED</Text>
                  <Text style={styles.summaryValue}>{pinnedNotesCount}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryBlock}>
                  <Text style={styles.summaryLabel}>WORDS</Text>
                  <Text style={styles.summaryValue}>{totalWords.toLocaleString()}</Text>
                </View>
              </View>
            )}

            {/* Search & Create Toolbar */}
            <View style={styles.toolbar}>
              <View style={styles.searchContainer}>
                <Feather name="search" size={16} color={theme.muted} style={styles.searchIcon} />
                <TextInput
                  ref={searchInputRef}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search notes or #tags…"
                  placeholderTextColor={theme.quiet}
                  style={styles.searchInput}
                  returnKeyType="search"
                  autoCorrect={false}
                  accessibilityLabel="Search text notes"
                />
                {trimmedQuery.length > 0 && (
                  <Pressable
                    onPress={() => setQuery('')}
                    hitSlop={8}
                    style={styles.clearSearchButton}
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                  >
                    <Feather name="x" size={12} color={theme.muted} />
                  </Pressable>
                )}
              </View>

              <Pressable
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                onPress={handleCreateNote}
                accessibilityRole="button"
              >
                <Text style={styles.primaryText}>+ New</Text>
              </Pressable>
            </View>

            {/* Filter & Sort Controls */}
            {textNotes.length > 0 && (
              <View style={styles.controlsRow}>
                <View style={styles.filterPills}>
                  <Pressable
                    style={[styles.filterPill, filter === 'all' && styles.filterPillActive]}
                    onPress={() => setFilter('all')}
                  >
                    <Text
                      style={[
                        styles.filterPillText,
                        filter === 'all' && styles.filterPillTextActive,
                      ]}
                    >
                      All ({activeNotesCount})
                    </Text>
                  </Pressable>

                  {pinnedNotesCount > 0 && (
                    <Pressable
                      style={[styles.filterPill, filter === 'pinned' && styles.filterPillActive]}
                      onPress={() => setFilter('pinned')}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          filter === 'pinned' && styles.filterPillTextActive,
                        ]}
                      >
                        Pinned ({pinnedNotesCount})
                      </Text>
                    </Pressable>
                  )}

                  {archivedNotesCount > 0 && (
                    <Pressable
                      style={[styles.filterPill, filter === 'archived' && styles.filterPillActive]}
                      onPress={() => setFilter('archived')}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          filter === 'archived' && styles.filterPillTextActive,
                        ]}
                      >
                        Archive ({archivedNotesCount})
                      </Text>
                    </Pressable>
                  )}
                </View>

                <Pressable
                  style={({ pressed }) => [styles.sortPill, pressed && styles.pressed]}
                  onPress={() => setSortIndex((prev) => (prev + 1) % SORT_CYCLE.length)}
                  accessibilityRole="button"
                  accessibilityLabel={`Sort notes: ${currentSort.label}`}
                >
                  <Feather name="sliders" size={12} color={theme.muted} />
                  <Text style={styles.sortPillText}>{currentSort.label}</Text>
                </Pressable>
              </View>
            )}

            {/* Dynamic Tag Filters */}
            {availableTags.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.tagFilterRow}
              >
                {selectedTag !== null && (
                  <Pressable
                    style={styles.tagFilterChip}
                    onPress={() => setSelectedTag(null)}
                  >
                    <Text style={styles.tagFilterText}>All tags</Text>
                  </Pressable>
                )}
                {availableTags.map(({ tag, count }) => {
                  const isActive = selectedTag === tag;
                  return (
                    <Pressable
                      key={tag}
                      style={[
                        styles.tagFilterChip,
                        isActive && styles.tagFilterChipActive,
                      ]}
                      onPress={() => setSelectedTag(isActive ? null : tag)}
                    >
                      <Text
                        style={[
                          styles.tagFilterText,
                          isActive && styles.tagFilterTextActive,
                        ]}
                      >
                        #{tag} ({count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            {/* Selection Bar or Section Title */}
            {selectionMode ? (
              <View style={styles.selectionToolbar}>
                <View style={styles.selectionInfo}>
                  <Text style={styles.selectionCount}>{selectedIds.size} selected</Text>
                  <Pressable onPress={handleSelectAll} hitSlop={6}>
                    <Text style={styles.selectAllLink}>
                      {selectedIds.size === visibleNotes.length ? 'Deselect all' : 'Select all'}
                    </Text>
                  </Pressable>
                </View>

                <Pressable onPress={() => void handleArchiveSelected()} hitSlop={6}>
                  <Text style={styles.archiveLink}>
                    {filter === 'archived' ? 'Restore' : 'Archive'}
                  </Text>
                </Pressable>

                <Pressable onPress={() => setSelectedIds(new Set())} hitSlop={6}>
                  <Text style={styles.cancelSelectionText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.deleteSelectedButton,
                    isDeletingSelected && styles.buttonDisabled,
                    pressed && !isDeletingSelected && styles.pressed,
                  ]}
                  onPress={handleDeleteSelected}
                  disabled={isDeletingSelected}
                >
                  {isDeletingSelected ? (
                    <ActivityIndicator size="small" color={theme.surface} />
                  ) : (
                    <Text style={styles.deleteSelectedText}>Delete</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              visibleNotes.length > 0 && (
                <View style={styles.listHeading}>
                  <Text style={styles.listTitle}>
                    {hasSearchOrTag
                      ? 'Matching notes'
                      : filter === 'archived'
                        ? 'Archived notes'
                        : filter === 'pinned'
                          ? 'Pinned notes'
                          : 'Your notes'}
                  </Text>
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{visibleNotes.length}</Text>
                  </View>
                </View>
              )
            )}
          </View>
        }
        ListEmptyComponent={
          initialSyncing && !hasSearchOrTag && textNotes.length === 0 ? (
            <SyncLoader message="Fetching your notes…" />
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Feather
                  name={hasSearchOrTag ? 'search' : filter === 'archived' ? 'archive' : 'edit-3'}
                  size={22}
                  color={theme.pine}
                />
              </View>

              <Text style={styles.emptyTitle}>
                {hasSearchOrTag
                  ? 'No matching notes'
                  : filter === 'archived'
                    ? 'Nothing archived'
                    : 'Capture thoughts & ideas'}
              </Text>

              <Text style={styles.emptyBody}>
                {hasSearchOrTag
                  ? 'Try clearing your search or tag filter.'
                  : filter === 'archived'
                    ? 'Archived notes will appear here when you tuck older drafts away.'
                    : 'Write quick notes, checklists, meeting takeaways, or plans with tags, pins, and undo/redo.'}
              </Text>

              {hasSearchOrTag ? (
                <Pressable
                  style={({ pressed }) => [styles.secondaryEmptyButton, pressed && styles.pressed]}
                  onPress={() => {
                    setQuery('');
                    setSelectedTag(null);
                  }}
                >
                  <Text style={styles.secondaryEmptyText}>Clear filters</Text>
                </Pressable>
              ) : filter === 'all' ? (
                <Pressable
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                  onPress={handleCreateNote}
                >
                  <Text style={styles.primaryText}>+ Write first note</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.canvas,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 28,
      gap: 12,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
      gap: 12,
    },
    headerContent: {
      flex: 1,
    },
    eyebrow: {
      color: theme.clay,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 1.1,
      marginBottom: 2,
    },
    title: {
      fontSize: 26,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.6,
    },
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.pine,
      borderRadius: 16,
      paddingVertical: 13,
      paddingHorizontal: 18,
      marginBottom: 16,
    },
    summaryBlock: {
      flex: 1,
      alignItems: 'flex-start',
    },
    summaryLabel: {
      color: theme.surface,
      opacity: 0.76,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.8,
    },
    summaryValue: {
      color: theme.surface,
      fontSize: 19,
      fontWeight: '800',
      marginTop: 2,
    },
    summaryDivider: {
      width: 1,
      height: 28,
      backgroundColor: theme.surface,
      opacity: 0.2,
      marginHorizontal: 12,
    },
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 12,
    },
    searchContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 12,
      height: 46,
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.ink,
      fontSize: 14,
      fontWeight: '500',
      paddingVertical: 8,
    },
    clearSearchButton: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButton: {
      backgroundColor: theme.pine,
      borderRadius: 14,
      paddingHorizontal: 16,
      height: 46,
      justifyContent: 'center',
      alignItems: 'center',
    },
    primaryText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 14,
    },
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginBottom: 10,
    },
    filterPills: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    filterPill: {
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    filterPillActive: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    filterPillText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '700',
    },
    filterPillTextActive: {
      color: theme.surface,
    },
    sortPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
    },
    sortPillText: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },
    tagFilterRow: {
      gap: 7,
      paddingBottom: 10,
    },
    tagFilterChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    tagFilterChipActive: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    tagFilterText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    tagFilterTextActive: {
      color: theme.surface,
    },
    listHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 2,
      marginBottom: 2,
    },
    listTitle: {
      color: theme.ink,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    countPill: {
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 10,
    },
    countPillText: {
      color: theme.ink,
      fontSize: 11,
      fontWeight: '700',
    },
    selectionToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.pine,
      borderRadius: 14,
      marginBottom: 2,
    },
    selectionInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    selectionCount: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '800',
    },
    selectAllLink: {
      color: theme.pine,
      fontSize: 12,
      fontWeight: '700',
    },
    archiveLink: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },
    cancelSelectionText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
    },
    deleteSelectedButton: {
      backgroundColor: theme.danger,
      borderRadius: 9,
      paddingHorizontal: 12,
      minHeight: 32,
      justifyContent: 'center',
      alignItems: 'center',
    },
    deleteSelectedText: {
      color: theme.surface,
      fontSize: 12,
      fontWeight: '700',
    },
    emptyState: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 24,
      paddingVertical: 36,
      alignItems: 'center',
      gap: 10,
      marginTop: 8,
    },
    emptyIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      color: theme.ink,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    emptyBody: {
      color: theme.muted,
      fontSize: 13,
      lineHeight: 20,
      textAlign: 'center',
      maxWidth: 280,
      marginBottom: 6,
    },
    secondaryEmptyButton: {
      backgroundColor: theme.surfaceSoft,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    secondaryEmptyText: {
      color: theme.ink,
      fontWeight: '700',
      fontSize: 13,
    },
    pressed: {
      opacity: 0.85,
    },
    buttonDisabled: {
      opacity: 0.5,
    },
  });
