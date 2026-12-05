import { AnimatedModal } from '@/components/animated-modal';
import { AnimatedProgressBar } from '@/components/animated-progress-bar';
import { NoteCard } from '@/components/note-card';
import { SyncLoader } from '@/components/sync-loader';
import { UserAvatar } from '@/components/user-avatar';
import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { calculateDashboard, formatCurrency, toPaise } from '@/lib/finance';
import { TextNoteColor } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const LEDGER_COLOR_OPTIONS: { key: TextNoteColor; label: string }[] = [
  { key: 'default', label: 'Default' },
  { key: 'lavender', label: 'Violet' },
  { key: 'pine', label: 'Mint' },
  { key: 'sky', label: 'Sky' },
  { key: 'sand', label: 'Amber' },
  { key: 'clay', label: 'Rose' },
];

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
  const [draftColorKey, setDraftColorKey] = useState<TextNoteColor>('default');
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

  const filteredNotes = useMemo(() => {
    const lower = trimmedQuery.toLowerCase();
    const matching = lower
      ? notes.filter((note) => note.title.toLowerCase().includes(lower))
      : [...notes];

    return matching.sort(
      (first, second) =>
        (Date.parse(second.createdAt) || 0) - (Date.parse(first.createdAt) || 0) ||
        first.id.localeCompare(second.id),
    );
  }, [notes, trimmedQuery]);

  const dashboard = useMemo(() => calculateDashboard(entries), [entries]);
  const paidPercent = Math.min(Math.max(Math.round(dashboard.paidPercent), 0), 100);
  const activeItemCount = useMemo(
    () => entries.filter((entry) => entry.status !== 'CANCELLED').length,
    [entries],
  );
  const pendingItemCount = useMemo(
    () => entries.filter((entry) => entry.status === 'PENDING').length,
    [entries],
  );
  const totalBudgetPaise = useMemo(
    () =>
      notes.reduce(
        (sum, note) => sum + (note.budgetPaise && note.budgetPaise > 0 ? note.budgetPaise : 0),
        0,
      ),
    [notes],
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
    (
      noteId?: string,
      title?: string,
      sourceNoteId?: string,
      budgetPaise?: number,
      colorKey?: TextNoteColor,
    ) => {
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
      setDraftColorKey(colorKey ?? 'default');
      setComposerOpen(true);
    },
    [],
  );

  const handleCreateNote = useCallback(() => openComposer(), [openComposer]);

  const handleEditNote = useCallback(
    (noteId: string, title: string) => {
      const targetNote = notes.find((note) => note.id === noteId);
      openComposer(noteId, title, undefined, targetNote?.budgetPaise, targetNote?.colorKey);
    },
    [notes, openComposer],
  );

  const handleCloneNote = useCallback(
    (noteId: string) => {
      const sourceNote = notes.find((note) => note.id === noteId);
      if (!sourceNote) return;
      openComposer(
        undefined,
        `${sourceNote.title}`,
        sourceNote.id,
        sourceNote.budgetPaise,
        sourceNote.colorKey,
      );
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
    setDraftColorKey('default');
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
        await updateNote(editingNoteId, cleaned, parsedBudget, draftColorKey);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
      } else if (cloningNoteId) {
        await cloneNote(cloningNoteId, cleaned, parsedBudget, draftColorKey);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
      } else {
        const note = await createNote(cleaned, parsedBudget, draftColorKey);
        titleInputRef.current?.blur();
        budgetInputRef.current?.blur();
        Keyboard.dismiss();
        setComposerOpen(false);
        router.push({ pathname: '/(app)/notes/[id]', params: { id: note.id } });
      }
      setDraftTitle('');
      setDraftBudget('');
      setDraftColorKey('default');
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
    draftColorKey,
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
    ({ item: note, index }: { item: (typeof filteredNotes)[number]; index: number }) => (
      <NoteCard
        note={note}
        entries={entries}
        accentIndex={index}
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
    <SafeAreaView style={styles.screen} edges={['top']}>
      <FlatList
        data={filteredNotes}
        keyExtractor={(note) => note.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={12}
        showsVerticalScrollIndicator={false}
        renderItem={renderNoteItem}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            {/* Top Identity Header */}
            <View style={styles.headerRow}>
              <View style={styles.headerContent}>
                <View style={styles.eyebrowRow}>
                  <View
                    style={[
                      styles.modePill,
                      {
                        backgroundColor: user?.isGuest ? theme.warningSoft : theme.primarySoft,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.modeDot,
                        {
                          backgroundColor: user?.isGuest ? theme.warning : theme.incomeBright,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.eyebrowText,
                        { color: user?.isGuest ? theme.warning : theme.primaryText },
                      ]}
                    >
                      {user?.isGuest ? 'LOCAL MODE' : 'CLOUD SYNCED'}
                    </Text>
                  </View>
                </View>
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
                  size={40}
                />
              </Pressable>
            </View>

            {/* Vibrant Gradient Financial Overview */}
            {notes.length > 0 && (
              <>
                <View style={styles.heroCard}>
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroLabelBlock}>
                      <Text style={styles.heroEyebrow}>TOTAL TRACKED</Text>
                      <Text style={styles.heroAmount} numberOfLines={1} adjustsFontSizeToFit>
                        {formatCurrency(dashboard.totalPaise, currency.code)}
                      </Text>
                    </View>

                    <View style={styles.heroLedgerPill}>
                      <Feather name="layers" size={12} color={theme.onHeroMuted} />
                      <Text style={styles.heroLedgerPillText}>
                        {notes.length} {notes.length === 1 ? 'ledger' : 'ledgers'} · {activeItemCount}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.heroProgressWrap}>
                    <View style={styles.heroProgressLabels}>
                      <Text style={styles.heroProgressTitle}>Overall settlement</Text>
                      <Text style={styles.heroProgressPct}>{paidPercent}% paid</Text>
                    </View>
                    <AnimatedProgressBar
                      percent={paidPercent}
                      fillColor={theme.heroPositive}
                      fillGradient={theme.gradients.progressIncome}
                      trackColor="rgba(255, 255, 255, 0.16)"
                      glow={theme.mode === 'dark'}
                      height={7}
                    />
                  </View>

                  {totalBudgetPaise > 0 && (
                    <View style={styles.heroBudgetBanner}>
                      <View style={styles.heroBudgetLeft}>
                        <Feather name="trending-up" size={13} color={theme.heroPositive} />
                        <Text style={styles.heroBudgetLabel}>Total Money In</Text>
                      </View>
                      <Text style={styles.heroBudgetAmount}>
                        {formatCurrency(totalBudgetPaise, currency.code)}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Compact Bento Row: Neon Mint Paid vs Neon Coral Pending */}
                <View style={styles.bentoRow}>
                  <View style={[styles.bentoCard, styles.bentoPaid]}>
                    <View style={styles.bentoHeader}>
                      <View style={[styles.bentoIcon, { backgroundColor: theme.incomeActionBg }]}>
                        <Feather name="check" size={11} color={theme.onIncomeAction} />
                      </View>
                      <Text style={[styles.bentoLabel, { color: theme.income }]}>
                        PAID · {paidPercent}%
                      </Text>
                      <View style={[styles.bentoPulseDot, styles.bentoPaidDot]} />
                    </View>
                    <Text style={styles.bentoValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(dashboard.paidPaise, currency.code)}
                    </Text>
                  </View>

                  <View style={[styles.bentoCard, styles.bentoPending]}>
                    <View style={styles.bentoHeader}>
                      <View style={[styles.bentoIcon, { backgroundColor: theme.expense }]}>
                        <Feather name="arrow-up-right" size={11} color={theme.onHero} />
                      </View>
                      <Text style={[styles.bentoLabel, { color: theme.expense }]}>
                        PENDING · {pendingItemCount}
                      </Text>
                      <View style={[styles.bentoPulseDot, styles.bentoPendingDot]} />
                    </View>
                    <Text style={styles.bentoValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(dashboard.pendingPaise, currency.code)}
                    </Text>
                  </View>
                </View>
              </>
            )}

            {/* Cloud Syncing Banner */}
            {initialSyncing && notes.length > 0 && (
              <View style={styles.syncingBanner}>
                <ActivityIndicator size="small" color={theme.primary} />
                <Text style={styles.syncingBannerText}>Syncing your ledgers from cloud…</Text>
              </View>
            )}

            {/* Gentle Cloud Backup Prompt for Guest Users */}
            {user?.isGuest && notes.length > 0 && !isBackupBannerDismissed && (
              <View style={styles.backupBanner}>
                <View style={styles.backupIconWrap}>
                  <Feather name="shield" size={16} color={theme.warning} />
                </View>
                <View style={styles.backupBannerCopy}>
                  <Text style={styles.backupBannerTitle}>Saved on this device only</Text>
                  <Text style={styles.backupBannerBody}>Link Google anytime to back up safely.</Text>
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
                    <ActivityIndicator size="small" color={theme.onPrimary} />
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
                  <Feather name="x" size={16} color={theme.textSecondary} />
                </Pressable>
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
                  key="search-input-field-notes-list"
                  ref={searchInputRef}
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search ledgers…"
                  placeholderTextColor={theme.textTertiary}
                  style={styles.searchInput}
                  returnKeyType="search"
                  autoCorrect={false}
                  accessibilityLabel="Search ledgers"
                />
                {hasSearchQuery && (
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

            {/* Selection Bar vs Section Heading */}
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
                    <ActivityIndicator size="small" color={theme.onPrimary} />
                  ) : (
                    <Text style={styles.deleteSelectedText}>Delete</Text>
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.listHeading}>
                <Text style={styles.listTitle}>
                  {hasSearchQuery ? 'Matching ledgers' : 'Your ledgers'}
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
                  name={hasSearchQuery ? 'search' : 'pie-chart'}
                  size={24}
                  color={theme.primaryText}
                />
              </View>

              <Text style={styles.emptyTitle}>
                {hasSearchQuery ? 'No matching ledgers' : 'Build your first ledger'}
              </Text>

              <Text style={styles.emptyBody}>
                {hasSearchQuery
                  ? `Nothing matched "${trimmedQuery}". Try a different keyword.`
                  : 'Group monthly bills, shared trips, and daily expenses into clear, trackable ledgers.'}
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
                  style={({ pressed }) => [styles.primaryButtonWide, pressed && styles.pressed]}
                  onPress={handleCreateNote}
                >
                  <Feather name="plus" size={16} color={theme.onPrimary} />
                  <Text style={styles.primaryText}>Create first ledger</Text>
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
        colorKey={draftColorKey}
        isEditing={Boolean(editingNoteId)}
        isCloning={Boolean(cloningNoteId)}
        isSubmitting={isSubmittingNote}
        inputRef={titleInputRef}
        budgetInputRef={budgetInputRef}
        onChangeTitle={setDraftTitle}
        onChangeBudget={setDraftBudget}
        onChangeColor={setDraftColorKey}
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
  colorKey: TextNoteColor;
  isEditing: boolean;
  isCloning: boolean;
  isSubmitting: boolean;
  inputRef: React.RefObject<TextInput | null>;
  budgetInputRef: React.RefObject<TextInput | null>;
  onChangeTitle: (value: string) => void;
  onChangeBudget: (value: string) => void;
  onChangeColor: (value: TextNoteColor) => void;
  onClose: () => void;
  onSubmit: () => void;
};

function NoteComposer({
  visible,
  title,
  budget,
  colorKey,
  isEditing,
  isCloning,
  isSubmitting,
  inputRef,
  budgetInputRef,
  onChangeTitle,
  onChangeBudget,
  onChangeColor,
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

  const modalHeading = isEditing ? 'Edit ledger' : isCloning ? 'Duplicate ledger' : 'New ledger';
  const submitLabel = isEditing ? 'Save changes' : isCloning ? 'Create copy' : 'Create ledger';

  return (
    <AnimatedModal visible={visible} onClose={onClose}>
      <View style={styles.modalTitleRow}>
        <View style={styles.modalBadge}>
          <Feather name={isEditing ? 'edit-3' : isCloning ? 'copy' : 'folder-plus'} size={17} color={theme.primaryText} />
        </View>
        <View style={styles.modalTitleCopy}>
          <Text style={styles.modalTitle}>{modalHeading}</Text>
          <Text style={styles.modalSubtitle}>
            {isEditing
              ? 'Update the name or starting budget for this ledger.'
              : isCloning
                ? 'All entries from the original ledger will be copied.'
                : 'Name your ledger and optionally set incoming money.'}
          </Text>
        </View>
      </View>

      <View style={styles.modalFieldGroup}>
        <Text style={styles.modalFieldLabel}>LEDGER NAME</Text>
        <TextInput
          key="note-composer-title-input"
          ref={inputRef}
          value={title}
          onChangeText={onChangeTitle}
          placeholder="e.g. Monthly Bills, Goa Trip…"
          placeholderTextColor={theme.textTertiary}
          style={styles.modalInput}
          returnKeyType="next"
          onSubmitEditing={() => budgetInputRef.current?.focus()}
          editable={visible && !isSubmitting}
        />
      </View>

      <View style={styles.modalFieldGroup}>
        <Text style={styles.modalFieldLabel}>MONEY IN / BUDGET (OPTIONAL)</Text>
        <View style={styles.modalBudgetRow}>
          <View style={styles.modalCurrencyBadge}>
            <Text style={styles.modalCurrency}>{currency.symbol}</Text>
          </View>
          <TextInput
            key="note-composer-budget-input"
            ref={budgetInputRef}
            value={budget}
            onChangeText={onChangeBudget}
            placeholder="e.g. 5000"
            keyboardType="decimal-pad"
            placeholderTextColor={theme.textTertiary}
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
              <Feather name="x" size={14} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={styles.modalFieldGroup}>
        <Text style={styles.modalFieldLabel}>BACKGROUND COLOR (OPTIONAL)</Text>
        <View style={styles.colorChoicesRow} accessibilityRole="radiogroup">
          {LEDGER_COLOR_OPTIONS.map((option) => {
            const swatch = theme.noteTints[option.key];
            const isSelected = colorKey === option.key;
            return (
              <Pressable
                key={option.key}
                style={({ pressed }) => [
                  styles.colorChoiceChip,
                  {
                    backgroundColor: swatch.background,
                    borderColor: isSelected ? swatch.accent : theme.divider,
                  },
                  isSelected && styles.colorChoiceChipSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => onChangeColor(option.key)}
                disabled={isSubmitting}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={`${option.label} card color`}
              >
                <View style={[styles.colorChoiceDot, { backgroundColor: swatch.accent }]} />
                <Text
                  style={[
                    styles.colorChoiceText,
                    isSelected && { color: theme.textPrimary, fontWeight: '800' },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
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
            <ActivityIndicator size="small" color={theme.onPrimary} />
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
      backgroundColor: theme.background,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 36,
    },
    headerStack: {
      gap: 11,
      marginBottom: 12,
    },

    /* Top Header */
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
    eyebrowRow: {
      flexDirection: 'row',
    },
    modePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
      borderRadius: Radii.pill,
    },
    modeDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    eyebrowText: {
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

    /* Gradient Hero Overview */
    heroCard: {
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      paddingHorizontal: 18,
      paddingVertical: 15,
      gap: 12,
      ...getCardElevation(theme, 'hero'),
    },
    heroTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 10,
    },
    heroLabelBlock: {
      flex: 1,
      gap: 2,
    },
    heroEyebrow: {
      color: theme.onHeroMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 1,
    },
    heroAmount: {
      color: theme.onHero,
      fontSize: 30,
      fontWeight: '800',
      letterSpacing: -0.9,
      fontVariant: ['tabular-nums'],
    },
    heroLedgerPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    heroLedgerPillText: {
      color: theme.onHero,
      fontSize: 11.5,
      fontWeight: '700',
    },
    heroProgressWrap: {
      gap: 7,
    },
    heroProgressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    heroProgressTitle: {
      color: theme.onHeroMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    heroProgressPct: {
      color: theme.heroPositive,
      fontSize: 12.5,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    heroBudgetBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'rgba(255, 255, 255, 0.13)',
      borderRadius: Radii.md,
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    heroBudgetLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    heroBudgetLabel: {
      color: theme.heroInfo,
      fontSize: 12,
      fontWeight: '700',
    },
    heroBudgetAmount: {
      color: theme.onHero,
      fontSize: 14,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    /* Compact Bento Cards */
    bentoRow: {
      flexDirection: 'row',
      gap: 9,
    },
    bentoCard: {
      flex: 1,
      borderRadius: Radii.lg,
      paddingHorizontal: 12,
      paddingVertical: 9,
      gap: 4,
      borderWidth: 1,
      ...getCardElevation(theme, 'subtle'),
    },
    bentoPaid: {
      backgroundColor: theme.incomeSoft,
      experimental_backgroundImage: theme.gradients.incomeTint,
      borderColor: theme.incomeBorder,
    },
    bentoPending: {
      backgroundColor: theme.expenseSoft,
      experimental_backgroundImage: theme.gradients.expenseTint,
      borderColor: theme.expenseBorder,
    },
    bentoHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    bentoPulseDot: {
      marginLeft: 'auto',
      width: 5.5,
      height: 5.5,
      borderRadius: 3,
    },
    bentoPaidDot: {
      backgroundColor: theme.income,
      ...(theme.mode === 'dark' ? getNeonGlow(theme.income, 6) : {}),
    },
    bentoPendingDot: {
      backgroundColor: theme.expense,
      ...(theme.mode === 'dark' ? getNeonGlow(theme.expense, 6) : {}),
    },
    bentoIcon: {
      width: 19,
      height: 19,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bentoLabel: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.65,
    },
    bentoValue: {
      color: theme.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: -0.4,
      fontVariant: ['tabular-nums'],
    },

    /* Banners */
    syncingBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
      paddingVertical: 11,
    },
    syncingBannerText: {
      color: theme.primaryText,
      fontSize: 13,
      fontWeight: '700',
    },
    backupBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.warningSoft,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.warningBorder,
      paddingHorizontal: 13,
      paddingVertical: 11,
    },
    backupIconWrap: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    backupBannerCopy: {
      flex: 1,
      gap: 1,
    },
    backupBannerTitle: {
      color: theme.textPrimary,
      fontSize: 13,
      fontWeight: '700',
    },
    backupBannerBody: {
      color: theme.textSecondary,
      fontSize: 11.5,
    },
    backupBannerButton: {
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
      minWidth: 68,
      alignItems: 'center',
    },
    backupBannerButtonText: {
      color: theme.onPrimary,
      fontSize: 12,
      fontWeight: '700',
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
      backgroundColor: theme.primary,
      paddingHorizontal: 16,
      borderRadius: Radii.md,
      justifyContent: 'center',
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.36)', 12) : getCardElevation(theme, 'card')),
    },
    primaryButtonWide: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
      backgroundColor: theme.primary,
      paddingHorizontal: 20,
      borderRadius: Radii.md,
      justifyContent: 'center',
      marginTop: 6,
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

    /* Selection Toolbar & List Heading */
    selectionToolbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.primary,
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
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 3,
    },
    countPillText: {
      color: theme.primaryText,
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
      backgroundColor: theme.primarySoft,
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

    /* Modal Styles */
    modalTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginTop: 4,
    },
    modalBadge: {
      width: 40,
      height: 40,
      borderRadius: Radii.sm,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalTitleCopy: {
      flex: 1,
      gap: 2,
    },
    modalTitle: {
      color: theme.textPrimary,
      fontSize: 19,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    modalSubtitle: {
      color: theme.textSecondary,
      fontSize: 12.5,
      lineHeight: 17,
    },
    modalFieldGroup: {
      gap: 6,
    },
    modalFieldLabel: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.7,
      marginLeft: 2,
    },
    modalInput: {
      backgroundColor: theme.inputBg,
      borderRadius: Radii.md,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      paddingHorizontal: 14,
      paddingVertical: 12,
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '600',
    },
    modalBudgetRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.inputBg,
      borderRadius: Radii.md,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      paddingHorizontal: 12,
    },
    modalCurrencyBadge: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: theme.primarySoft,
    },
    modalCurrency: {
      color: theme.primaryText,
      fontSize: 15,
      fontWeight: '800',
    },
    modalBudgetInput: {
      flex: 1,
      paddingVertical: 12,
      color: theme.textPrimary,
      fontSize: 16,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    modalClearButton: {
      padding: 6,
    },
    colorChoicesRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 7,
    },
    colorChoiceChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: Radii.pill,
      borderWidth: 1.5,
      paddingHorizontal: 10,
      paddingVertical: 6.5,
    },
    colorChoiceChipSelected: {
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.25)', 8) : {}),
    },
    colorChoiceDot: {
      width: 9,
      height: 9,
      borderRadius: 4.5,
    },
    colorChoiceText: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    modalActions: {
      flexDirection: 'row',
      gap: 10,
      marginTop: 4,
    },
    modalSecondary: {
      flex: 1,
      minHeight: 46,
      borderRadius: Radii.md,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalSecondaryText: {
      color: theme.textPrimary,
      fontSize: 14.5,
      fontWeight: '700',
    },
    modalPrimary: {
      flex: 1.3,
      minHeight: 46,
      borderRadius: Radii.md,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalPrimaryText: {
      color: theme.onPrimary,
      fontSize: 14.5,
      fontWeight: '800',
    },
  });
