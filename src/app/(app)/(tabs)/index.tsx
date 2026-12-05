import { AnimatedModal } from '@/components/animated-modal';
import {
  AnimatedProgressBar,
  MultiSegmentBar,
  SegmentSlice,
} from '@/components/animated-progress-bar';
import { NoteCard } from '@/components/note-card';
import { SyncLoader } from '@/components/sync-loader';
import { UserAvatar } from '@/components/user-avatar';
import {
  getCardElevation,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { calculateDashboard, formatCurrency, getNoteSummary, toPaise } from '@/lib/finance';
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

  const filteredNotes = useMemo(() => {
    const lower = trimmedQuery.toLowerCase();
    const matching = lower
      ? notes.filter((note) => note.title.toLowerCase().includes(lower))
      : [...notes];

    return matching.sort(
      (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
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

  // Accurate real-data ledger spending breakdown
  const breakdownSlices = useMemo(() => {
    const withTotals = notes
      .map((note) => ({
        id: note.id,
        title: note.title,
        totalPaise: getNoteSummary(note, entries).totalPaise,
      }))
      .filter((item) => item.totalPaise > 0)
      .sort((a, b) => b.totalPaise - a.totalPaise);

    if (withTotals.length < 2 || dashboard.totalPaise <= 0) return [];

    const top = withTotals.slice(0, 4);
    const restTotal = withTotals.slice(4).reduce((sum, item) => sum + item.totalPaise, 0);

    const items: (SegmentSlice & { label: string; sharePercent: number })[] = top.map(
      (item, idx) => ({
        key: item.id,
        label: item.title,
        value: item.totalPaise,
        color: theme.chartPalette[idx % theme.chartPalette.length],
        sharePercent: Math.round((item.totalPaise / dashboard.totalPaise) * 100),
      }),
    );

    if (restTotal > 0) {
      items.push({
        key: 'other',
        label: 'Other',
        value: restTotal,
        color: theme.textTertiary,
        sharePercent: Math.max(1, Math.round((restTotal / dashboard.totalPaise) * 100)),
      });
    }

    return items;
  }, [dashboard.totalPaise, entries, notes, theme.chartPalette, theme.textTertiary]);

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
                  {user?.isGuest ? 'MoneyTracker' : user?.displayName?.trim() || 'MoneyTracker'}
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
                      trackColor="rgba(255, 255, 255, 0.22)"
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

                {/* Bento Summary Row: Paid vs Pending */}
                <View style={styles.bentoRow}>
                  <View style={[styles.bentoCard, styles.bentoPaid]}>
                    <View style={styles.bentoHeader}>
                      <View style={[styles.bentoIcon, { backgroundColor: theme.incomeBright }]}>
                        <Feather name="check" size={13} color={theme.onHero} />
                      </View>
                      <Text style={[styles.bentoLabel, { color: theme.income }]}>PAID</Text>
                    </View>
                    <Text style={styles.bentoValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(dashboard.paidPaise, currency.code)}
                    </Text>
                    <Text style={styles.bentoSub}>{paidPercent}% of active spend</Text>
                  </View>

                  <View style={[styles.bentoCard, styles.bentoPending]}>
                    <View style={styles.bentoHeader}>
                      <View style={[styles.bentoIcon, { backgroundColor: theme.warning }]}>
                        <Feather name="clock" size={13} color={theme.onHero} />
                      </View>
                      <Text style={[styles.bentoLabel, { color: theme.warning }]}>PENDING</Text>
                    </View>
                    <Text style={styles.bentoValue} numberOfLines={1} adjustsFontSizeToFit>
                      {formatCurrency(dashboard.pendingPaise, currency.code)}
                    </Text>
                    <Text style={styles.bentoSub}>
                      {pendingItemCount} {pendingItemCount === 1 ? 'item due' : 'items due'}
                    </Text>
                  </View>
                </View>

                {/* Ledger Distribution Visualization (when 2+ active ledgers) */}
                {breakdownSlices.length >= 2 && (
                  <View style={styles.chartCard}>
                    <View style={styles.chartHeader}>
                      <View style={styles.chartTitleRow}>
                        <View style={styles.chartIconBadge}>
                          <Feather name="pie-chart" size={13} color={theme.primaryText} />
                        </View>
                        <Text style={styles.chartTitle}>Spending by ledger</Text>
                      </View>
                      <Text style={styles.chartHint}>Active share</Text>
                    </View>

                    <MultiSegmentBar segments={breakdownSlices} height={11} />

                    <View style={styles.legendGrid}>
                      {breakdownSlices.map((slice) => (
                        <View key={slice.key} style={styles.legendItem}>
                          <View style={[styles.legendDot, { backgroundColor: slice.color }]} />
                          <Text style={styles.legendName} numberOfLines={1}>
                            {slice.label}
                          </Text>
                          <Text style={styles.legendPct}>{slice.sharePercent}%</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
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
      gap: 14,
      marginBottom: 14,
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
      borderRadius: Radii.hero,
      padding: 20,
      gap: 16,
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
      gap: 4,
    },
    heroEyebrow: {
      color: theme.onHeroMuted,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1,
    },
    heroAmount: {
      color: theme.onHero,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -1,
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

    /* Bento Cards */
    bentoRow: {
      flexDirection: 'row',
      gap: 10,
    },
    bentoCard: {
      flex: 1,
      borderRadius: Radii.xl,
      padding: 15,
      gap: 6,
      borderWidth: 1,
      ...getCardElevation(theme, 'subtle'),
    },
    bentoPaid: {
      backgroundColor: theme.incomeSoft,
      borderColor: theme.incomeBorder,
    },
    bentoPending: {
      backgroundColor: theme.warningSoft,
      borderColor: theme.warningBorder,
    },
    bentoHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    bentoIcon: {
      width: 24,
      height: 24,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bentoLabel: {
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    bentoValue: {
      color: theme.textPrimary,
      fontSize: 21,
      fontWeight: '800',
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    bentoSub: {
      color: theme.textSecondary,
      fontSize: 11.5,
      fontWeight: '600',
    },

    /* Ledger Distribution Chart */
    chartCard: {
      backgroundColor: theme.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.divider,
      padding: 16,
      gap: 12,
      ...getCardElevation(theme, 'subtle'),
    },
    chartHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    chartTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    chartIconBadge: {
      width: 26,
      height: 26,
      borderRadius: 8,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chartTitle: {
      color: theme.textPrimary,
      fontSize: 14.5,
      fontWeight: '700',
    },
    chartHint: {
      color: theme.textTertiary,
      fontSize: 11.5,
      fontWeight: '600',
    },
    legendGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    legendItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      width: '47%',
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    legendName: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    legendPct: {
      color: theme.textPrimary,
      fontSize: 12,
      fontWeight: '700',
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
      ...getCardElevation(theme, 'card'),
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
