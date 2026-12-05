import { SyncLoader } from '@/components/sync-loader';
import { TextNoteCard } from '@/components/text-note-card';
import { UserAvatar } from '@/components/user-avatar';
import {
  getCardElevation,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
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
  { value: 'created', label: 'Created' },
  { value: 'updated', label: 'Recent' },
  { value: 'title', label: 'A–Z' },
  { value: 'words', label: 'Longest' },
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
          <View style={styles.headerStack}>
            {/* Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerContent}>
                <View style={styles.eyebrowPill}>
                  <Feather name="feather" size={11} color={theme.notes} />
                  <Text style={styles.eyebrowText}>
                    {user?.isGuest ? 'LOCAL NOTEBOOK' : 'CLOUD NOTES'}
                  </Text>
                </View>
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
                  size={40}
                />
              </Pressable>
            </View>

            {/* Lavender Gradient Notes Summary Banner */}
            {activeNotesCount > 0 && (
              <View style={styles.heroSummary}>
                <View style={styles.summaryTile}>
                  <View style={styles.summaryIconBadge}>
                    <Feather name="file-text" size={13} color={theme.onHeroMuted} />
                  </View>
                  <Text style={styles.summaryValue}>{activeNotesCount}</Text>
                  <Text style={styles.summaryLabel}>NOTES</Text>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryTile}>
                  <View style={styles.summaryIconBadge}>
                    <Feather name="bookmark" size={13} color={theme.heroWarning} />
                  </View>
                  <Text style={styles.summaryValue}>{pinnedNotesCount}</Text>
                  <Text style={styles.summaryLabel}>PINNED</Text>
                </View>

                <View style={styles.summaryDivider} />

                <View style={styles.summaryTile}>
                  <View style={styles.summaryIconBadge}>
                    <Feather name="type" size={13} color={theme.heroInfo} />
                  </View>
                  <Text style={styles.summaryValue}>{totalWords.toLocaleString()}</Text>
                  <Text style={styles.summaryLabel}>WORDS</Text>
                </View>
              </View>
            )}

            {/* Search & Create Toolbar */}
            <View style={styles.toolbar}>
              <View style={styles.searchContainer}>
                <Feather
                  name="search"
                  size={16}
                  color={theme.textTertiary}
                  style={styles.searchIcon}
                />
                <TextInput
                  ref={searchInputRef}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search notes or #tags…"
                  placeholderTextColor={theme.textTertiary}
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
                    <Feather name="x" size={12} color={theme.textSecondary} />
                  </Pressable>
                )}
              </View>

              <Pressable
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                onPress={handleCreateNote}
                accessibilityRole="button"
              >
                <Feather name="plus" size={16} color={theme.onPrimary} />
                <Text style={styles.primaryText}>New</Text>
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
                      style={[styles.filterPill, filter === 'pinned' && styles.filterPillPinned]}
                      onPress={() => setFilter('pinned')}
                    >
                      <Feather
                        name="bookmark"
                        size={11}
                        color={filter === 'pinned' ? theme.onPrimary : theme.warning}
                      />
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
                  <Feather name="sliders" size={12} color={theme.notes} />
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
                  <Pressable style={styles.tagFilterChip} onPress={() => setSelectedTag(null)}>
                    <Text style={styles.tagFilterText}>All tags</Text>
                  </Pressable>
                )}
                {availableTags.map(({ tag, count }) => {
                  const isActive = selectedTag === tag;
                  return (
                    <Pressable
                      key={tag}
                      style={[styles.tagFilterChip, isActive && styles.tagFilterChipActive]}
                      onPress={() => setSelectedTag(isActive ? null : tag)}
                    >
                      <Text style={[styles.tagFilterText, isActive && styles.tagFilterTextActive]}>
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
                    <ActivityIndicator size="small" color={theme.onPrimary} />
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
                          : 'Your notebook'}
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
                  size={24}
                  color={theme.notes}
                />
              </View>

              <Text style={styles.emptyTitle}>
                {hasSearchOrTag
                  ? 'No matching notes'
                  : filter === 'archived'
                    ? 'Nothing archived'
                    : 'Capture thoughts & plans'}
              </Text>

              <Text style={styles.emptyBody}>
                {hasSearchOrTag
                  ? 'Try clearing your search or tag filter.'
                  : filter === 'archived'
                    ? 'Archived notes will appear here when you tuck older drafts away.'
                    : 'Jot down rich color-coded notes, checklists, meeting takeaways, and ideas with tags, pins, and undo/redo.'}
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
                  style={({ pressed }) => [styles.primaryButtonWide, pressed && styles.pressed]}
                  onPress={handleCreateNote}
                >
                  <Feather name="plus" size={16} color={theme.onPrimary} />
                  <Text style={styles.primaryText}>Write first note</Text>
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
      backgroundColor: theme.background,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 32,
    },
    headerStack: {
      gap: 12,
      marginBottom: 14,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 12,
    },
    headerContent: {
      flex: 1,
      gap: 4,
    },
    eyebrowPill: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.notesSoft,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
      borderRadius: Radii.pill,
    },
    eyebrowText: {
      color: theme.notes,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    title: {
      color: theme.textPrimary,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.7,
    },

    /* Gradient Notes Summary Card */
    heroSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.gradients.heroNotesFallback,
      experimental_backgroundImage: theme.gradients.heroNotes,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.notesBorder,
      paddingVertical: 15,
      paddingHorizontal: 14,
      ...getCardElevation(theme, 'hero'),
    },
    summaryTile: {
      flex: 1,
      alignItems: 'center',
      gap: 3,
    },
    summaryIconBadge: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 2,
    },
    summaryValue: {
      color: theme.onHero,
      fontSize: 20,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    summaryLabel: {
      color: theme.onHeroMuted,
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    summaryDivider: {
      width: StyleSheet.hairlineWidth,
      height: 44,
      backgroundColor: 'rgba(255, 255, 255, 0.22)',
    },

    /* Toolbar */
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    searchContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: Radii.md,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 12,
      minHeight: 46,
      ...getCardElevation(theme, 'subtle'),
    },
    searchIcon: {
      marginRight: 8,
    },
    searchInput: {
      flex: 1,
      color: theme.textPrimary,
      fontSize: 14.5,
      paddingVertical: 10,
    },
    clearSearchButton: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 46,
      backgroundColor: theme.notes,
      paddingHorizontal: 16,
      borderRadius: Radii.md,
      justifyContent: 'center',
      ...getCardElevation(theme, 'card'),
    },
    primaryButtonWide: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
      backgroundColor: theme.notes,
      paddingHorizontal: 20,
      borderRadius: Radii.md,
      justifyContent: 'center',
      marginTop: 4,
    },
    primaryText: {
      color: theme.onPrimary,
      fontWeight: '800',
      fontSize: 14,
    },
    pressed: {
      opacity: 0.85,
    },
    buttonDisabled: {
      opacity: 0.6,
    },

    /* Filters & Tags */
    controlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    filterPills: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      flexWrap: 'wrap',
    },
    filterPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 7.5,
      borderRadius: Radii.pill,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    filterPillActive: {
      backgroundColor: theme.notes,
      borderColor: theme.notes,
    },
    filterPillPinned: {
      backgroundColor: theme.warning,
      borderColor: theme.warning,
    },
    filterPillText: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    filterPillTextActive: {
      color: theme.onPrimary,
    },
    sortPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 7.5,
      borderRadius: Radii.pill,
      backgroundColor: theme.notesSoft,
    },
    sortPillText: {
      color: theme.notes,
      fontSize: 12,
      fontWeight: '700',
    },

    tagFilterRow: {
      flexDirection: 'row',
      gap: 7,
      paddingVertical: 2,
    },
    tagFilterChip: {
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 11,
      paddingVertical: 5.5,
    },
    tagFilterChipActive: {
      backgroundColor: theme.notesSoft,
      borderColor: theme.notes,
    },
    tagFilterText: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    tagFilterTextActive: {
      color: theme.notes,
      fontWeight: '800',
    },

    /* Selection Bar & Heading */
    selectionToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.notesSoft,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.notes,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    selectionInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    selectionCount: {
      color: theme.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    selectAllLink: {
      color: theme.notes,
      fontSize: 13,
      fontWeight: '700',
    },
    archiveLink: {
      color: theme.primaryText,
      fontSize: 13,
      fontWeight: '700',
    },
    cancelSelectionText: {
      color: theme.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    deleteSelectedButton: {
      backgroundColor: theme.error,
      borderRadius: Radii.sm,
      paddingHorizontal: 12,
      paddingVertical: 6.5,
      minWidth: 64,
      alignItems: 'center',
    },
    deleteSelectedText: {
      color: theme.onPrimary,
      fontSize: 12.5,
      fontWeight: '800',
    },
    listHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    listTitle: {
      color: theme.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    countPill: {
      backgroundColor: theme.notesSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    countPillText: {
      color: theme.notes,
      fontSize: 12,
      fontWeight: '800',
    },

    /* Empty State */
    emptyState: {
      backgroundColor: theme.surface,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 24,
      paddingVertical: 36,
      alignItems: 'center',
      gap: 12,
      ...getCardElevation(theme, 'card'),
    },
    emptyIcon: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: theme.notesSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },
    emptyTitle: {
      color: theme.textPrimary,
      fontSize: 19,
      fontWeight: '800',
      textAlign: 'center',
    },
    emptyBody: {
      color: theme.textSecondary,
      fontSize: 13.5,
      lineHeight: 20,
      textAlign: 'center',
      maxWidth: 290,
    },
    secondaryEmptyButton: {
      borderRadius: Radii.md,
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 18,
      paddingVertical: 11,
      marginTop: 4,
    },
    secondaryEmptyText: {
      color: theme.textPrimary,
      fontWeight: '700',
      fontSize: 13.5,
    },
  });
