import { AnimatedProgressBar } from '@/components/animated-progress-bar';
import { EntryItem } from '@/components/entry-item';
import { UpiAppPicker } from '@/components/upi-app-picker';
import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, formatNoteShareSummary, getNoteSummary, sortEntries } from '@/lib/finance';
import { detectInstalledUpiApps, openUpiPayment, openUpiPaymentWithApp, UpiApp } from '@/lib/upi';
import { MoneyEntry } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type StatusFilter = 'ALL' | 'PENDING' | 'PAID';

export default function NoteDetailScreen() {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    notes,
    entries,
    upiLabels,
    deleteEntry,
    deleteEntries,
    setEntriesPaidStatus,
    togglePaidStatus,
  } = useAppData();

  const note = useMemo(() => notes.find((item) => item.id === id), [notes, id]);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(() => new Set());
  const [isApplyingBulk, setApplyingBulk] = useState(false);

  const [payingEntry, setPayingEntry] = useState<MoneyEntry | null>(null);
  const [upiApps, setUpiApps] = useState<UpiApp[]>([]);
  const [detectingApps, setDetectingApps] = useState(false);

  const selectionMode = selectedEntryIds.size > 0;

  const allNoteEntries = useMemo(
    () => sortEntries(entries.filter((entry) => entry.noteId === id), 'created'),
    [entries, id],
  );

  const filteredEntries = useMemo(() => {
    if (statusFilter === 'ALL') return allNoteEntries;
    return allNoteEntries.filter((entry) => entry.status === statusFilter);
  }, [allNoteEntries, statusFilter]);

  const summary = useMemo(() => (note ? getNoteSummary(note, entries) : null), [entries, note]);

  const paidProgress = useMemo(() => {
    const total = summary?.totalPaise ?? 0;
    if (total <= 0) return 0;
    return Math.min(100, Math.round(((summary?.paidPaise ?? 0) / total) * 100));
  }, [summary]);

  const openCreateForm = useCallback(() => {
    if (!note) return;
    router.push({
      pathname: '/(app)/entry-form',
      params: { noteId: note.id, mode: 'create' },
    });
  }, [note]);

  const handleEditEntry = useCallback((entry: MoneyEntry) => {
    router.push({
      pathname: '/(app)/entry-form',
      params: { noteId: entry.noteId, mode: 'edit', entryId: entry.id },
    });
  }, []);

  const handleDeleteEntry = useCallback(
    (entryId: string) => {
      Alert.alert('Delete entry?', 'This action cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteEntry(entryId);
            } catch (error) {
              Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
            }
          },
        },
      ]);
    },
    [deleteEntry],
  );

  const handleCloneEntry = useCallback((entry: MoneyEntry) => {
    router.push({
      pathname: '/(app)/entry-form',
      params: { noteId: entry.noteId, mode: 'clone', entryId: entry.id },
    });
  }, []);

  const handlePay = useCallback(async (entry: MoneyEntry) => {
    if (entry.amountPaise <= 0) {
      Alert.alert('Invalid amount', 'Enter a valid amount before paying.');
      return;
    }

    setPayingEntry(entry);
    setDetectingApps(true);
    try {
      const installed = await detectInstalledUpiApps();
      setUpiApps(installed);
    } finally {
      setDetectingApps(false);
    }
  }, []);

  const launchGenericUpi = useCallback(
    async (entry: MoneyEntry) => {
      const didOpen = await openUpiPayment(entry, note?.title ?? 'Chit Note');
      if (!didOpen) {
        Alert.alert(
          'No UPI app found',
          'Install a UPI app like Google Pay, PhonePe, or Paytm to make this payment. The entry remains pending.',
        );
        return;
      }
      setPayingEntry(null);
      router.push({ pathname: '/(app)/payment-confirm', params: { entryId: entry.id, returnTo: 'note' } });
    },
    [note?.title],
  );

  const handlePickUpiApp = useCallback(
    async (app: UpiApp) => {
      if (!payingEntry) return;
      const didOpen = await openUpiPaymentWithApp(payingEntry, note?.title ?? 'Chit Note', app);
      if (!didOpen) {
        Alert.alert('Could not open app', `${app.name} did not respond. Try another UPI app.`);
        return;
      }
      const entry = payingEntry;
      setPayingEntry(null);
      router.push({ pathname: '/(app)/payment-confirm', params: { entryId: entry.id, returnTo: 'note' } });
    },
    [payingEntry, note?.title],
  );

  const handleMarkPaid = useCallback(
    async (entry: MoneyEntry) => {
      try {
        await togglePaidStatus(entry.id, true);
      } catch (error) {
        Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
      }
    },
    [togglePaidStatus],
  );

  const handleMarkPending = useCallback(
    async (entry: MoneyEntry) => {
      try {
        await togglePaidStatus(entry.id, false);
      } catch (error) {
        Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
      }
    },
    [togglePaidStatus],
  );

  const toggleEntrySelection = useCallback((entryId: string) => {
    setSelectedEntryIds((current) => {
      const next = new Set(current);
      if (next.has(entryId)) next.delete(entryId);
      else next.add(entryId);
      return next;
    });
  }, []);

  const startEntrySelection = useCallback((entryId: string) => {
    setSelectedEntryIds((current) => new Set(current).add(entryId));
  }, []);

  const handleSelectAll = useCallback(() => {
    if (selectedEntryIds.size === filteredEntries.length) {
      setSelectedEntryIds(new Set());
    } else {
      setSelectedEntryIds(new Set(filteredEntries.map((e) => e.id)));
    }
  }, [selectedEntryIds.size, filteredEntries]);

  const handleEntryPress = useCallback(
    (entry: MoneyEntry) => {
      if (selectionMode) toggleEntrySelection(entry.id);
      else handleEditEntry(entry);
    },
    [selectionMode, toggleEntrySelection, handleEditEntry],
  );

  const handleBulkSetPaidStatus = useCallback(
    async (confirmed: boolean) => {
      const entryIds = [...selectedEntryIds];
      if (entryIds.length === 0 || isApplyingBulk) return;
      setApplyingBulk(true);
      try {
        await setEntriesPaidStatus(entryIds, confirmed);
        setSelectedEntryIds(new Set());
      } catch (error) {
        Alert.alert('Update failed', error instanceof Error ? error.message : 'Unknown error');
      } finally {
        setApplyingBulk(false);
      }
    },
    [selectedEntryIds, isApplyingBulk, setEntriesPaidStatus],
  );

  const handleDeleteSelectedEntries = useCallback(() => {
    const entryIds = [...selectedEntryIds];
    if (entryIds.length === 0 || isApplyingBulk) return;

    const label = entryIds.length === 1 ? '1 entry' : `${entryIds.length} entries`;
    Alert.alert('Delete selected?', `Delete ${label}? This action cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setApplyingBulk(true);
          try {
            await deleteEntries(entryIds);
            setSelectedEntryIds(new Set());
          } catch (error) {
            Alert.alert('Delete failed', error instanceof Error ? error.message : 'Unknown error');
          } finally {
            setApplyingBulk(false);
          }
        },
      },
    ]);
  }, [selectedEntryIds, isApplyingBulk, deleteEntries]);

  const renderEntry = useCallback(
    ({ item: entry }: { item: MoneyEntry }) => (
      <EntryItem
        entry={entry}
        upiLabel={
          entry.recipientUpiId ? upiLabels[entry.recipientUpiId.trim().toLowerCase()] : undefined
        }
        onEdit={() => handleEditEntry(entry)}
        onDelete={() => handleDeleteEntry(entry.id)}
        onClone={() => handleCloneEntry(entry)}
        onPay={currency.code === 'INR' || entry.recipientUpiId?.trim() ? () => handlePay(entry) : undefined}
        onMarkPaid={() => handleMarkPaid(entry)}
        onMarkPending={() => handleMarkPending(entry)}
        onPress={() => handleEntryPress(entry)}
        onLongPress={() => startEntrySelection(entry.id)}
        selected={selectedEntryIds.has(entry.id)}
        selectionMode={selectionMode}
      />
    ),
    [
      currency.code,
      handleEditEntry,
      handleDeleteEntry,
      handleCloneEntry,
      handlePay,
      handleMarkPaid,
      handleMarkPending,
      handleEntryPress,
      startEntrySelection,
      selectedEntryIds,
      selectionMode,
      upiLabels,
    ],
  );

  const handleShareSummary = useCallback(async () => {
    if (!note) return;
    const message = formatNoteShareSummary(note, entries, currency.code);
    try {
      await Share.share({
        title: note.title,
        message,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      Alert.alert('Unable to share', error instanceof Error ? error.message : 'Unknown error');
    }
  }, [currency.code, note, entries]);

  if (!note) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={styles.notFoundWrapper}>
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Feather name="help-circle" size={24} color={theme.primaryText} />
            </View>
            <Text style={styles.emptyTitle}>Ledger not found</Text>
            <Text style={styles.emptyBody}>This ledger may have been deleted or synced out.</Text>
            <Pressable
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              onPress={() => router.back()}
            >
              <Text style={styles.primaryText}>Go back</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <Stack.Screen
        options={{
          title: note.title,
          headerRight:
            allNoteEntries.length > 0
              ? () => (
                  <Pressable
                    onPress={() => void handleShareSummary()}
                    hitSlop={8}
                    style={({ pressed }) => [styles.headerShareButton, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel="Share ledger summary"
                  >
                    <Feather name="share-2" size={18} color={theme.primaryText} />
                  </Pressable>
                )
              : undefined,
        }}
      />
      <FlatList
        data={filteredEntries}
        keyExtractor={(entry) => entry.id}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={15}
        showsVerticalScrollIndicator={false}
        renderItem={renderEntry}
        ListHeaderComponent={
          <View style={styles.headerStack}>
            {(allNoteEntries.length > 0 || summary?.budgetPaise !== undefined) && (
              <>
                {/* Hero Gradient Ledger Card */}
                <View style={styles.heroCard}>
                  <View style={styles.heroTopRow}>
                    <View style={styles.heroTitleCol}>
                      <Text style={styles.heroEyebrow}>
                        {summary?.budgetPaise !== undefined ? 'PLANNED OUTFLOW' : 'TOTAL TRACKED'}
                      </Text>
                      <Text style={styles.heroTotal} numberOfLines={1} adjustsFontSizeToFit>
                        {formatCurrency(summary?.totalPaise ?? 0, currency.code)}
                      </Text>
                    </View>
                    <View style={styles.heroCountPill}>
                      <Text style={styles.heroCountText}>
                        {allNoteEntries.length} {allNoteEntries.length === 1 ? 'item' : 'items'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.progressSection}>
                    <View style={styles.progressLabels}>
                      <Text style={styles.progressLabel}>Settlement</Text>
                      <Text style={styles.progressPct}>{paidProgress}%</Text>
                    </View>
                    <AnimatedProgressBar
                      percent={paidProgress}
                      fillColor={theme.heroPositive}
                      fillGradient={theme.gradients.progressIncome}
                      trackColor="rgba(255, 255, 255, 0.16)"
                      glow={theme.mode === 'dark'}
                      height={7}
                    />
                  </View>

                  <View style={styles.heroMetricsRow}>
                    <View style={styles.heroMetricCard}>
                      <View style={styles.heroMetricLabelRow}>
                        <View style={[styles.heroDot, { backgroundColor: theme.heroPositive }]} />
                        <Text style={styles.heroMetricLabel}>PAID</Text>
                      </View>
                      <Text style={styles.heroMetricValue} numberOfLines={1}>
                        {formatCurrency(summary?.paidPaise ?? 0, currency.code)}
                      </Text>
                    </View>

                    <View style={styles.heroMetricCard}>
                      <View style={styles.heroMetricLabelRow}>
                        <View style={[styles.heroDot, { backgroundColor: theme.expense }]} />
                        <Text style={styles.heroMetricLabel}>PENDING</Text>
                      </View>
                      <Text style={styles.heroMetricValue} numberOfLines={1}>
                        {formatCurrency(summary?.pendingPaise ?? 0, currency.code)}
                      </Text>
                    </View>
                  </View>

                  {summary?.budgetPaise !== undefined && summary.unallocatedPaise !== undefined && (
                    <View style={styles.heroBudgetStrip}>
                      <View>
                        <Text style={styles.heroMetricLabel}>MONEY IN</Text>
                        <Text style={styles.heroBudgetValue}>
                          {formatCurrency(summary.budgetPaise, currency.code)}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.heroBudgetPill,
                          summary.unallocatedPaise < 0 && styles.heroBudgetPillOver,
                        ]}
                      >
                        <Text
                          style={[
                            styles.heroBudgetPillText,
                            summary.unallocatedPaise < 0 && styles.heroBudgetPillTextOver,
                          ]}
                        >
                          {summary.unallocatedPaise < 0
                            ? `Over by ${formatCurrency(Math.abs(summary.unallocatedPaise), currency.code)}`
                            : `${formatCurrency(summary.unallocatedPaise, currency.code)} left`}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>

                {/* Status Filter Bar vs Selection Toolbar */}
                {allNoteEntries.length > 0 &&
                  (selectionMode ? (
                    <View style={styles.selectionCard}>
                      <View style={styles.selectionHeaderRow}>
                        <View style={styles.selectionLeftGroup}>
                          <Text style={styles.selectionCount}>{selectedEntryIds.size} selected</Text>
                          <Pressable onPress={handleSelectAll} hitSlop={6}>
                            <Text style={styles.selectAllLink}>
                              {selectedEntryIds.size === filteredEntries.length
                                ? 'Deselect all'
                                : 'Select all'}
                            </Text>
                          </Pressable>
                        </View>
                        <Pressable
                          onPress={() => setSelectedEntryIds(new Set())}
                          disabled={isApplyingBulk}
                          hitSlop={8}
                        >
                          <Text style={styles.cancelSelectionText}>Cancel</Text>
                        </Pressable>
                      </View>

                      <View style={styles.bulkActionsRow}>
                        <Pressable
                          style={({ pressed }) => [
                            styles.bulkPaidButton,
                            isApplyingBulk && styles.buttonDisabled,
                            pressed && !isApplyingBulk && styles.pressed,
                          ]}
                          onPress={() => handleBulkSetPaidStatus(true)}
                          disabled={isApplyingBulk}
                        >
                          <Text style={styles.bulkPaidText}>Mark paid</Text>
                        </Pressable>

                        <Pressable
                          style={({ pressed }) => [
                            styles.bulkPendingButton,
                            isApplyingBulk && styles.buttonDisabled,
                            pressed && !isApplyingBulk && styles.pressed,
                          ]}
                          onPress={() => handleBulkSetPaidStatus(false)}
                          disabled={isApplyingBulk}
                        >
                          <Text style={styles.bulkPendingText}>Pending</Text>
                        </Pressable>

                        <Pressable
                          style={({ pressed }) => [
                            styles.bulkDeleteButton,
                            isApplyingBulk && styles.buttonDisabled,
                            pressed && !isApplyingBulk && styles.pressed,
                          ]}
                          onPress={handleDeleteSelectedEntries}
                          disabled={isApplyingBulk}
                        >
                          {isApplyingBulk ? (
                            <ActivityIndicator size="small" color={theme.onPrimary} />
                          ) : (
                            <Text style={styles.bulkDeleteText}>Delete</Text>
                          )}
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.filterRow}>
                      {(
                        [
                          {
                            key: 'ALL',
                            label: `All (${allNoteEntries.length})`,
                            dotColor: theme.primary,
                          },
                          {
                            key: 'PENDING',
                            label: `Pending (${allNoteEntries.filter((e) => e.status === 'PENDING').length})`,
                            dotColor: theme.expense,
                          },
                          {
                            key: 'PAID',
                            label: `Paid (${allNoteEntries.filter((e) => e.status === 'PAID').length})`,
                            dotColor: theme.incomeBright,
                          },
                        ] as { key: StatusFilter; label: string; dotColor: string }[]
                      ).map(({ key, label, dotColor }) => {
                        const active = statusFilter === key;
                        return (
                          <Pressable
                            key={key}
                            style={[styles.filterPill, active && styles.filterPillActive]}
                            onPress={() => setStatusFilter(key)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: active }}
                          >
                            {!active && (
                              <View style={[styles.filterDot, { backgroundColor: dotColor }]} />
                            )}
                            <Text
                              style={[styles.filterPillText, active && styles.filterPillTextActive]}
                            >
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              {allNoteEntries.length === 0 ? (
                <Text style={styles.emptySymbol}>{currency.symbol}</Text>
              ) : (
                <Feather name="check-circle" size={24} color={theme.income} />
              )}
            </View>
            <Text style={styles.emptyTitle}>
              {allNoteEntries.length === 0
                ? 'No items in this ledger'
                : `No ${statusFilter.toLowerCase()} items`}
            </Text>
            <Text style={styles.emptyBody}>
              {allNoteEntries.length === 0
                ? currency.code === 'INR'
                  ? 'Tap the + button below to add an expense, bill, or UPI payment.'
                  : 'Tap the + button below to add an expense, bill, or payment.'
                : 'Switch filter tabs above to view other items in this ledger.'}
            </Text>
            {allNoteEntries.length === 0 && (
              <Pressable
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                onPress={openCreateForm}
              >
                <Feather name="plus" size={16} color={theme.onPrimary} />
                <Text style={styles.primaryText}>Add first item</Text>
              </Pressable>
            )}
          </View>
        }
      />

      <Pressable
        style={({ pressed }) => [styles.floatingButton, pressed && styles.fabPressed]}
        onPress={openCreateForm}
        accessibilityRole="button"
        accessibilityLabel="Add item"
      >
        <Feather name="plus" size={26} color={theme.onPrimary} />
      </Pressable>

      <UpiAppPicker
        visible={payingEntry !== null}
        apps={upiApps}
        loading={detectingApps}
        onSelect={handlePickUpiApp}
        onSelectGeneric={() => {
          if (payingEntry) void launchGenericUpi(payingEntry);
        }}
        onClose={() => setPayingEntry(null)}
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
    container: {
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 112,
      gap: 12,
    },
    headerStack: {
      gap: 14,
      marginBottom: 4,
    },
    headerShareButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },

    /* Hero Gradient Summary */
    heroCard: {
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      padding: 20,
      gap: 15,
      ...getCardElevation(theme, 'hero'),
    },
    heroTopRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 10,
    },
    heroTitleCol: {
      flex: 1,
      gap: 3,
    },
    heroEyebrow: {
      color: theme.onHeroMuted,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 1,
    },
    heroTotal: {
      color: theme.onHero,
      fontSize: 34,
      fontWeight: '800',
      letterSpacing: -1,
      fontVariant: ['tabular-nums'],
    },
    heroCountPill: {
      backgroundColor: 'rgba(255, 255, 255, 0.17)',
      borderRadius: Radii.pill,
      paddingHorizontal: 11,
      paddingVertical: 5,
    },
    heroCountText: {
      color: theme.onHero,
      fontSize: 11.5,
      fontWeight: '700',
    },
    progressSection: {
      gap: 6,
    },
    progressLabels: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    progressLabel: {
      color: theme.onHeroMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    progressPct: {
      color: theme.heroPositive,
      fontSize: 12.5,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    heroMetricsRow: {
      flexDirection: 'row',
      gap: 10,
    },
    heroMetricCard: {
      flex: 1,
      backgroundColor: 'rgba(255, 255, 255, 0.13)',
      borderRadius: Radii.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 3,
    },
    heroMetricLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
    },
    heroDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: 3.5,
    },
    heroMetricLabel: {
      color: theme.onHeroMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    heroMetricValue: {
      color: theme.onHero,
      fontSize: 16,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    heroBudgetStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: 'rgba(255, 255, 255, 0.2)',
      paddingTop: 12,
    },
    heroBudgetValue: {
      color: theme.onHero,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    heroBudgetPill: {
      backgroundColor: 'rgba(16, 185, 129, 0.25)',
      borderRadius: Radii.pill,
      paddingHorizontal: 11,
      paddingVertical: 5,
    },
    heroBudgetPillOver: {
      backgroundColor: 'rgba(244, 63, 94, 0.35)',
    },
    heroBudgetPillText: {
      color: theme.heroPositive,
      fontSize: 12,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    heroBudgetPillTextOver: {
      color: theme.heroDangerText,
    },

    /* Filter Tabs & Selection Card */
    filterRow: {
      flexDirection: 'row',
      gap: 8,
    },
    filterPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingVertical: 10,
      paddingHorizontal: 10,
    },
    filterPillActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    filterDot: {
      width: 6.5,
      height: 6.5,
      borderRadius: 3.5,
    },
    filterPillText: {
      color: theme.textSecondary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    filterPillTextActive: {
      color: theme.onPrimary,
    },

    selectionCard: {
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.primary,
      padding: 14,
      gap: 10,
    },
    selectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    selectionLeftGroup: {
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
    bulkActionsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    bulkPaidButton: {
      flex: 1,
      minHeight: 38,
      borderRadius: Radii.sm,
      backgroundColor: theme.incomeActionBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bulkPaidText: {
      color: theme.onIncomeAction,
      fontSize: 12.5,
      fontWeight: '800',
    },
    bulkPendingButton: {
      flex: 1,
      minHeight: 38,
      borderRadius: Radii.sm,
      backgroundColor: theme.warningSoft,
      borderWidth: 1,
      borderColor: theme.warning,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bulkPendingText: {
      color: theme.warning,
      fontSize: 12.5,
      fontWeight: '800',
    },
    bulkDeleteButton: {
      minHeight: 38,
      paddingHorizontal: 14,
      borderRadius: Radii.sm,
      backgroundColor: theme.error,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bulkDeleteText: {
      color: theme.onPrimary,
      fontSize: 12.5,
      fontWeight: '800',
    },

    /* Empty & Missing States */
    notFoundWrapper: {
      flex: 1,
      justifyContent: 'center',
      padding: 20,
    },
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
    emptySymbol: {
      color: theme.primaryText,
      fontSize: 24,
      fontWeight: '800',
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
      maxWidth: 280,
    },
    primaryButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 48,
      backgroundColor: theme.primary,
      borderRadius: Radii.md,
      paddingHorizontal: 20,
      justifyContent: 'center',
      marginTop: 4,
    },
    primaryText: {
      color: theme.onPrimary,
      fontSize: 14.5,
      fontWeight: '800',
    },

    /* FAB */
    floatingButton: {
      position: 'absolute',
      right: 20,
      bottom: 24,
      width: 58,
      height: 58,
      borderRadius: 20,
      backgroundColor: theme.primary,
      experimental_backgroundImage: theme.gradients.heroFinance,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.45)', 16) : getCardElevation(theme, 'hero')),
    },
    fabPressed: {
      opacity: 0.9,
      transform: [{ scale: 0.96 }],
    },
    pressed: {
      opacity: 0.82,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
  });
