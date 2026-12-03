import { AnimatedModal } from '@/components/animated-modal';
import { NoteCard } from '@/components/note-card';
import { SyncLoader } from '@/components/sync-loader';
import { UserAvatar } from '@/components/user-avatar';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getNoteSummary, toPaise } from '@/lib/finance';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const {
    notes,
    entries,
    user,
    initialSyncing,
    createNote,
    updateNote,
    deleteNote,
    deleteNotes,
    cloneNote,
    signIn,
  } = useAppData();

  const [query, setQuery] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBudget, setDraftBudget] = useState('');
  const [isComposerOpen, setComposerOpen] = useState(false);
  const [isSubmittingNote, setSubmittingNote] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [cloningNoteId, setCloningNoteId] = useState<string | null>(null);
  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(() => new Set());
  const [isDeletingSelected, setDeletingSelected] = useState(false);
  const [isBackupBannerDismissed, setBackupBannerDismissed] = useState(false);
  const [isLinkingGoogle, setLinkingGoogle] = useState(false);
  const titleInputRef = useRef<TextInput>(null);
  const budgetInputRef = useRef<TextInput>(null);
  const searchInputRef = useRef<TextInput>(null);

  const selectionMode = selectedNoteIds.size > 0;
  const trimmedQuery = query.trim();
  const hasSearchQuery = trimmedQuery.length > 0;

  // Sort without mutating state, and filter efficiently
  const filteredNotes = useMemo(() => {
    const lower = trimmedQuery.toLowerCase();
    const matching = lower
      ? notes.filter((note) => note.title.toLowerCase().includes(lower))
      : [...notes];

    return matching.sort(
      (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
    );
  }, [notes, trimmedQuery]);

  // Overall tracked total for quick glance
  const totalTracked = useMemo(
    () => notes.reduce((acc, note) => acc + getNoteSummary(note, entries).totalPaise, 0),
    [notes, entries],
  );

  const avatarInitial = useMemo(() => {
    if (user?.isGuest) return 'C';
    const trimmed = user?.displayName?.trim();
    return trimmed ? trimmed[0].toUpperCase() : 'C';
  }, [user?.displayName, user?.isGuest]);

  const handleLinkGoogle = useCallback(async () => {
    if (isLinkingGoogle) return;
    setLinkingGoogle(true);
    try {
      await signIn();
      Alert.alert('Cloud backup enabled', 'Your local notes are now synced with your Google account.');
    } catch (error) {
      Alert.alert('Unable to link Google', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setLinkingGoogle(false);
    }
  }, [isLinkingGoogle, signIn]);

  const openComposer = useCallback(
    (noteId?: string, title?: string, sourceNoteId?: string, budgetPaise?: number) => {
      searchInputRef.current?.blur();
      setEditingNoteId(noteId ?? null);
      setCloningNoteId(sourceNoteId ?? null);
      setDraftTitle(title ?? '');
      setDraftBudget(
        budgetPaise && budgetPaise > 0
          ? budgetPaise % 100 === 0
            ? String(budgetPaise / 100)
            : (budgetPaise / 100).toFixed(2)
          : '',
      );
      setComposerOpen(true);
    },
    [],
  );

  const handleCreateNote = useCallback(() => openComposer(), [openComposer]);

  const handleEditNote = useCallback(
    (noteId: string, title: string) => {
      const targetNote = notes.find((note) => note.id === noteId);
      openComposer(noteId, title, undefined, targetNote?.budgetPaise);
    },
    [notes, openComposer],
  );

  const handleCloneNote = useCallback(
    (noteId: string) => {
      const sourceNote = notes.find((note) => note.id === noteId);
      if (!sourceNote) return;
      openComposer(undefined, `${sourceNote.title}`, sourceNote.id, sourceNote.budgetPaise);
    },
    [notes, openComposer],
  );

  const closeComposer = useCallback(() => {
    if (isSubmittingNote) return;
    titleInputRef.current?.blur();
    budgetInputRef.current?.blur();
    searchInputRef.current?.blur();
    Keyboard.dismiss();
    setDraftTitle('');
    setDraftBudget('');
    setEditingNoteId(null);
    setCloningNoteId(null);
    setComposerOpen(false);
  }, [isSubmittingNote]);

  const submitNote = useCallback(async () => {
    if (isSubmittingNote) return;
    const cleaned = draftTitle.trim();
    if (!cleaned) {
      Alert.alert('Title required', 'Please enter a title for your note.');
      return;
    }

    const parsedBudget = draftBudget.trim() ? toPaise(draftBudget) : undefined;
    if (draftBudget.trim() && (!parsedBudget || parsedBudget <= 0)) {
      Alert.alert('Invalid amount', `Amount in must be greater than ${formatCurrency(0, currency.code)}.`);
      return;
    }

    setSubmittingNote(true);
    try {
      if (editingNoteId) {
        await updateNote(editingNoteId, cleaned, parsedBudget);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
      } else if (cloningNoteId) {
        await cloneNote(cloningNoteId, cleaned, parsedBudget);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
      } else {
        const note = await createNote(cleaned, parsedBudget);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
        router.push({ pathname: '/(app)/notes/[id]', params: { id: note.id } });
      }
      setDraftTitle('');
      setDraftBudget('');
      setEditingNoteId(null);
      setCloningNoteId(null);
    } catch (error) {
      Alert.alert('Unable to save note', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmittingNote(false);
    }
  }, [
    currency.code,
    isSubmittingNote,
    draftTitle,
    draftBudget,
    editingNoteId,
    cloningNoteId,
    updateNote,
    cloneNote,
    createNote,
  ]);

  const handleDeleteNote = useCallback(
    (noteId: string) => {
      Alert.alert('Delete note?', 'This will remove the note and all its entries.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteNote(noteId);
            } catch (error) {
              Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
            }
          },
        },
      ]);
    },
    [deleteNote],
  );

  const toggleNoteSelection = useCallback((noteId: string) => {
    setSelectedNoteIds((current) => {
      const next = new Set(current);
      if (next.has(noteId)) next.delete(noteId);
      else next.add(noteId);
      return next;
    });
  }, []);

  const startNoteSelection = useCallback((noteId: string) => {
    setSelectedNoteIds((current) => new Set(current).add(noteId));
  }, []);

  const handleSelectAll = useCallback(() => {
    if (selectedNoteIds.size === filteredNotes.length) {
      setSelectedNoteIds(new Set());
    } else {
      setSelectedNoteIds(new Set(filteredNotes.map((n) => n.id)));
    }
  }, [selectedNoteIds.size, filteredNotes]);

  const handleNotePress = useCallback(
    (noteId: string) => {
      if (selectionMode) {
        toggleNoteSelection(noteId);
        return;
      }
      router.push({ pathname: '/(app)/notes/[id]', params: { id: noteId } });
    },
    [selectionMode, toggleNoteSelection],
  );

  const handleDeleteSelected = useCallback(() => {
    const noteIds = [...selectedNoteIds];
    if (noteIds.length === 0 || isDeletingSelected) return;

    const label = noteIds.length === 1 ? '1 note' : `${noteIds.length} notes`;
    Alert.alert('Delete selected?', `Delete ${label} and all their entries?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setDeletingSelected(true);
          try {
            await deleteNotes(noteIds);
            setSelectedNoteIds(new Set());
          } catch (error) {
            Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
          } finally {
            setDeletingSelected(false);
          }
        },
      },
    ]);
  }, [selectedNoteIds, isDeletingSelected, deleteNotes]);

  const renderNoteItem = useCallback(
    ({ item: note }: { item: (typeof filteredNotes)[number] }) => (
      <NoteCard
        note={note}
        entries={entries}
        onPress={() => handleNotePress(note.id)}
        onLongPress={() => startNoteSelection(note.id)}
        selected={selectedNoteIds.has(note.id)}
        selectionMode={selectionMode}
        onEdit={() => handleEditNote(note.id, note.title)}
        onClone={() => handleCloneNote(note.id)}
        onDelete={() => handleDeleteNote(note.id)}
      />
    ),
    [
      entries,
      handleNotePress,
      startNoteSelection,
      selectedNoteIds,
      selectionMode,
      handleEditNote,
      handleCloneNote,
      handleDeleteNote,
    ],
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <FlatList
        data={filteredNotes}
        keyExtractor={(note) => note.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        showsVerticalScrollIndicator={false}
        renderItem={renderNoteItem}
        ListHeaderComponent={
          <View>
            {/* Top Identity Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerContent}>
                <Text style={styles.eyebrow}>{user?.isGuest ? 'LOCAL MODE' : 'WELCOME BACK'}</Text>
                <Text style={styles.title} numberOfLines={1}>
                  {user?.isGuest ? 'Chit Note' : user?.displayName?.trim() || 'Chit Note'}
                </Text>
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

            {/* Quick Summary Strip (shown when notes exist) */}
            {notes.length > 0 && (
              <View style={styles.summaryStrip}>
                <View style={styles.summaryPrimary}>
                  <Text style={styles.summaryPrimaryLabel}>TOTAL TRACKED</Text>
                  <Text style={styles.summaryPrimaryValue} numberOfLines={1} adjustsFontSizeToFit>
                    {formatCurrency(totalTracked, currency.code)}
                  </Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summarySecondary}>
                  <Text style={styles.summarySecondaryLabel}>NOTES</Text>
                  <Text style={styles.summarySecondaryValue}>{notes.length}</Text>
                </View>
              </View>
            )}

            {/* Initial Cloud Sync Status Banner when cached/local notes exist */}
            {initialSyncing && notes.length > 0 && (
              <View style={styles.syncingBanner}>
                <ActivityIndicator size="small" color={theme.pine} />
                <Text style={styles.syncingBannerText}>Syncing your notes from cloud…</Text>
              </View>
            )}

            {/* Gentle Cloud Backup Prompt for Guest Users */}
            {user?.isGuest && notes.length > 0 && !isBackupBannerDismissed && (
              <View style={styles.backupBanner}>
                <View style={styles.backupBannerCopy}>
                  <Text style={styles.backupBannerTitle}>Saved on this device only</Text>
                  <Text style={styles.backupBannerBody}>Link Google anytime to back up your notes.</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.backupBannerButton,
                    isLinkingGoogle && styles.buttonDisabled,
                    pressed && !isLinkingGoogle && styles.pressed,
                  ]}
                  onPress={() => void handleLinkGoogle()}
                  disabled={isLinkingGoogle}
                  accessibilityRole="button"
                >
                  {isLinkingGoogle ? (
                    <ActivityIndicator size="small" color={theme.surface} />
                  ) : (
                    <Text style={styles.backupBannerButtonText}>Back up</Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={() => setBackupBannerDismissed(true)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss backup reminder"
                >
                  <Feather name="x" size={16} color={theme.muted} />
                </Pressable>
              </View>
            )}

            {/* Search & Create Toolbar */}
            <View style={styles.toolbar}>
              <View style={styles.searchContainer}>
                <Feather name="search" size={16} color={theme.muted} style={styles.searchIcon} />
                <TextInput
                  key="search-input-field-notes-list"
                  ref={searchInputRef}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search notes…"
                  placeholderTextColor={theme.quiet}
                  style={styles.searchInput}
                  returnKeyType="search"
                  autoCorrect={false}
                  accessibilityLabel="Search notes"
                />
                {hasSearchQuery && (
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

            {/* Contextual Selection Bar vs Section Title */}
            {selectionMode ? (
              <View style={styles.selectionToolbar}>
                <View style={styles.selectionInfo}>
                  <Text style={styles.selectionCount}>{selectedNoteIds.size} selected</Text>
                  <Pressable onPress={handleSelectAll} hitSlop={6}>
                    <Text style={styles.selectAllLink}>
                      {selectedNoteIds.size === filteredNotes.length ? 'Deselect all' : 'Select all'}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onPress={() => setSelectedNoteIds(new Set())}
                  disabled={isDeletingSelected}
                  hitSlop={8}
                >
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
              <View style={styles.listHeading}>
                <Text style={styles.listTitle}>
                  {hasSearchQuery ? 'Search results' : 'Your notes'}
                </Text>
                <View style={styles.countPill}>
                  <Text style={styles.countPillText}>{filteredNotes.length}</Text>
                </View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          initialSyncing && !hasSearchQuery ? (
            <SyncLoader />
          ) : (
            <View style={styles.emptyState}>
              <View style={styles.emptyIcon}>
                <Feather
                  name={hasSearchQuery ? 'search' : 'file-plus'}
                  size={22}
                  color={theme.pine}
                />
              </View>

              <Text style={styles.emptyTitle}>
                {hasSearchQuery ? 'No matching notes' : 'A fresh start'}
              </Text>

              <Text style={styles.emptyBody}>
                {hasSearchQuery
                  ? `Nothing matched "${trimmedQuery}". Try a different keyword.`
                  : 'Create your first note to organize expenses, recurring bills, payments, and financial goals.'}
              </Text>

              {hasSearchQuery ? (
                <Pressable
                  style={({ pressed }) => [styles.secondaryEmptyButton, pressed && styles.pressed]}
                  onPress={() => setQuery('')}
                >
                  <Text style={styles.secondaryEmptyText}>Clear search</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                  onPress={handleCreateNote}
                >
                  <Text style={styles.primaryText}>+ Create your first note</Text>
                </Pressable>
              )}
            </View>
          )
        }
      />

      <NoteComposer
        visible={isComposerOpen}
        title={draftTitle}
        budget={draftBudget}
        isEditing={Boolean(editingNoteId)}
        isCloning={Boolean(cloningNoteId)}
        isSubmitting={isSubmittingNote}
        inputRef={titleInputRef}
        budgetInputRef={budgetInputRef}
        onChangeTitle={setDraftTitle}
        onChangeBudget={setDraftBudget}
        onClose={closeComposer}
        onSubmit={submitNote}
      />
    </SafeAreaView>
  );
}

type NoteComposerProps = {
  visible: boolean;
  title: string;
  budget: string;
  isEditing: boolean;
  isCloning: boolean;
  isSubmitting: boolean;
  inputRef: React.RefObject<TextInput | null>;
  budgetInputRef: React.RefObject<TextInput | null>;
  onChangeTitle: (value: string) => void;
  onChangeBudget: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
};

function NoteComposer({
  visible,
  title,
  budget,
  isEditing,
  isCloning,
  isSubmitting,
  inputRef,
  budgetInputRef,
  onChangeTitle,
  onChangeBudget,
  onClose,
  onSubmit,
}: NoteComposerProps) {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  useEffect(() => {
    if (!visible) {
      inputRef.current?.blur();
      budgetInputRef.current?.blur();
      return;
    }
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [visible, inputRef, budgetInputRef]);

  const modalHeading = isEditing ? 'Edit note' : isCloning ? 'Duplicate note' : 'New note';
  const submitLabel = isEditing ? 'Save' : isCloning ? 'Create copy' : 'Create';

  return (
    <AnimatedModal visible={visible} onClose={onClose}>
      <Text style={styles.modalTitle}>{modalHeading}</Text>
      <Text style={styles.modalSubtitle}>
        {isEditing
          ? 'Update the name or starting amount for this note.'
          : isCloning
            ? 'All entries from the original note will be copied.'
            : 'Name your note and optionally set a starting lump sum.'}
      </Text>

      <View style={styles.modalFieldGroup}>
        <Text style={styles.modalFieldLabel}>NOTE NAME</Text>
        <TextInput
          key="note-composer-title-input"
          ref={inputRef}
          value={title}
          onChangeText={onChangeTitle}
          placeholder="e.g. Monthly Groceries, Goa Trip…"
          placeholderTextColor={theme.quiet}
          style={styles.modalInput}
          returnKeyType="next"
          onSubmitEditing={() => budgetInputRef.current?.focus()}
          editable={visible && !isSubmitting}
        />
      </View>

      <View style={styles.modalFieldGroup}>
        <Text style={styles.modalFieldLabel}>AMOUNT IN / BUDGET (OPTIONAL)</Text>
        <View style={styles.modalBudgetRow}>
          <Text style={styles.modalCurrency}>{currency.symbol}</Text>
          <TextInput
            key="note-composer-budget-input"
            ref={budgetInputRef}
            value={budget}
            onChangeText={onChangeBudget}
            placeholder="e.g. 5000"
            keyboardType="decimal-pad"
            placeholderTextColor={theme.quiet}
            style={styles.modalBudgetInput}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            editable={visible && !isSubmitting}
          />
          {budget.length > 0 && !isSubmitting && (
            <Pressable
              onPress={() => onChangeBudget('')}
              hitSlop={6}
              style={styles.modalClearButton}
              accessibilityRole="button"
              accessibilityLabel="Clear budget"
            >
              <Feather name="x" size={14} color={theme.muted} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.modalActions}>
        <Pressable
          style={({ pressed }) => [styles.modalSecondary, pressed && styles.pressed]}
          onPress={onClose}
          disabled={isSubmitting}
        >
          <Text style={styles.modalSecondaryText}>Cancel</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.modalPrimary,
            isSubmitting && styles.buttonDisabled,
            pressed && !isSubmitting && styles.pressed,
          ]}
          onPress={onSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color={theme.surface} />
          ) : (
            <Text style={styles.modalPrimaryText}>{submitLabel}</Text>
          )}
        </Pressable>
      </View>
    </AnimatedModal>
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
      paddingBottom: 32,
      gap: 12,
    },

    /* Header */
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

    /* Summary Strip */
    summaryStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.pine,
      borderRadius: 16,
      paddingVertical: 14,
      paddingHorizontal: 18,
      marginBottom: 16,
      ...Platform.select({
        ios: {
          shadowColor: theme.pine,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.2,
          shadowRadius: 10,
        },
        android: {
          elevation: 3,
        },
      }),
    },
    summaryPrimary: {
      flex: 1,
      paddingRight: 12,
    },
    summaryPrimaryLabel: {
      color: theme.surface,
      opacity: 0.75,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.8,
    },
    summaryPrimaryValue: {
      color: theme.surface,
      fontSize: 21,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.4,
      marginTop: 2,
    },
    summaryDivider: {
      width: 1,
      height: 30,
      backgroundColor: theme.surface,
      opacity: 0.2,
      marginHorizontal: 14,
    },
    summarySecondary: {
      alignItems: 'flex-end',
    },
    summarySecondaryLabel: {
      color: theme.surface,
      opacity: 0.75,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.8,
    },
    summarySecondaryValue: {
      color: theme.surface,
      fontSize: 20,
      fontWeight: '800',
      marginTop: 2,
    },

    /* Guest Backup Banner */
    syncingBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: 14,
    },
    syncingBannerText: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '600',
    },
    backupBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 14,
      paddingVertical: 11,
      marginBottom: 14,
      gap: 10,
    },
    backupBannerCopy: {
      flex: 1,
      gap: 1,
    },
    backupBannerTitle: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '700',
    },
    backupBannerBody: {
      color: theme.muted,
      fontSize: 11,
    },
    backupBannerButton: {
      backgroundColor: theme.pine,
      borderRadius: 10,
      paddingHorizontal: 12,
      minHeight: 32,
      minWidth: 72,
      justifyContent: 'center',
      alignItems: 'center',
    },
    backupBannerButtonText: {
      color: theme.surface,
      fontSize: 12,
      fontWeight: '700',
    },

    /* Search & Create */
    toolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 18,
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
      paddingVertical: 0,
    },
    clearSearchButton: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 6,
    },
    primaryButton: {
      backgroundColor: theme.pine,
      paddingHorizontal: 18,
      height: 46,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
    },
    primaryText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 14,
    },
    pressed: {
      opacity: 0.82,
      transform: [{ scale: 0.98 }],
    },
    buttonDisabled: {
      opacity: 0.55,
    },

    /* List Heading & Selection Bar */
    listHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 2,
    },
    listTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.3,
    },
    countPill: {
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.line,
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
      gap: 12,
      paddingHorizontal: 14,
      paddingVertical: 10,
      marginBottom: 2,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.pine,
      borderRadius: 14,
    },
    selectionInfo: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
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
    cancelSelectionText: {
      color: theme.muted,
      fontSize: 13,
      fontWeight: '600',
      paddingVertical: 6,
    },
    deleteSelectedButton: {
      backgroundColor: theme.danger,
      borderRadius: 10,
      paddingHorizontal: 14,
      minHeight: 34,
      minWidth: 68,
      justifyContent: 'center',
      alignItems: 'center',
    },
    deleteSelectedText: {
      color: theme.surface,
      fontSize: 12,
      fontWeight: '700',
    },

    /* Empty State */
    emptyState: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 24,
      paddingVertical: 36,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      marginTop: 6,
    },
    emptyIcon: {
      width: 54,
      height: 54,
      borderRadius: 18,
      backgroundColor: theme.surfaceSoft,
      justifyContent: 'center',
      alignItems: 'center',
    },
    emptyTitle: {
      fontSize: 19,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.3,
    },
    emptyBody: {
      textAlign: 'center',
      color: theme.muted,
      fontSize: 13,
      lineHeight: 20,
      marginBottom: 4,
    },
    secondaryEmptyButton: {
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 12,
    },
    secondaryEmptyText: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '700',
    },

    /* Composer Modal */
    modalTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.4,
    },
    modalSubtitle: {
      fontSize: 13,
      color: theme.muted,
      marginTop: 4,
      marginBottom: 14,
    },
    modalFieldGroup: {
      gap: 6,
      marginBottom: 12,
    },
    modalFieldLabel: {
      color: theme.muted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.8,
      marginLeft: 2,
    },
    modalInput: {
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.canvas,
      borderRadius: 13,
      paddingHorizontal: 14,
      paddingVertical: 13,
      fontSize: 15,
      color: theme.ink,
    },
    modalBudgetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.line,
      backgroundColor: theme.canvas,
      borderRadius: 13,
      paddingHorizontal: 14,
    },
    modalCurrency: {
      color: theme.pine,
      fontSize: 17,
      fontWeight: '800',
      marginRight: 6,
    },
    modalBudgetInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 16,
      fontWeight: '700',
      color: theme.ink,
    },
    modalClearButton: {
      padding: 6,
    },
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 10,
      marginTop: 6,
    },
    modalSecondary: {
      borderRadius: 12,
      paddingHorizontal: 16,
      minHeight: 42,
      justifyContent: 'center',
      backgroundColor: theme.surfaceSoft,
    },
    modalSecondaryText: {
      color: theme.ink,
      fontWeight: '600',
      fontSize: 13,
    },
    modalPrimary: {
      borderRadius: 12,
      paddingHorizontal: 20,
      minHeight: 42,
      minWidth: 84,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: theme.pine,
    },
    modalPrimaryText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 13,
    },
  });