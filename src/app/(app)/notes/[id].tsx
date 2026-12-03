import { EntryItem } from '@/components/entry-item';
import { UpiAppPicker } from '@/components/upi-app-picker';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
  Platform,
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

  const handleEditEntry = useCallback(
    (entry: MoneyEntry) => {
      router.push({
        pathname: '/(app)/entry-form',
        params: { noteId: entry.noteId, mode: 'edit', entryId: entry.id },
      });
    },
    [],
  );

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
              <Text style={styles.emptyIconText}>?</Text>
            </View>
            <Text style={styles.emptyTitle}>Note not found</Text>
            <Text style={styles.emptyBody}>This note may have been deleted or synced out.</Text>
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
                    accessibilityLabel="Share note summary"
                  >
                    <Feather name="share" size={19} color={theme.ink} />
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
                {/* Hero Ledger Summary Card */}
                <View style={styles.heroCard}>
                  <View style={styles.heroTopRow}>
                    <View>
                      <Text style={styles.heroEyebrow}>
                        {summary?.budgetPaise !== undefined ? 'PLANNED OUT' : 'TOTAL TRACKED'}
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

                  {/* Visual Completion Progress Bar */}
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${paidProgress}%` }]} />
                  </View>

                  <View style={styles.heroMetricsRow}>
                    <View style={styles.heroMetricBlock}>
                      <Text style={styles.heroMetricLabel}>PAID · {paidProgress}%</Text>
                      <Text style={styles.heroMetricValue} numberOfLines={1}>
                        {formatCurrency(summary?.paidPaise ?? 0, currency.code)}
                      </Text>
                    </View>

                    <View style={styles.heroMetricDivider} />

                    <View style={[styles.heroMetricBlock, styles.heroMetricRight]}>
                      <Text style={styles.heroMetricLabel}>PENDING</Text>
                      <Text style={styles.heroMetricValue} numberOfLines={1}>
                        {formatCurrency(summary?.pendingPaise ?? 0, currency.code)}
                      </Text>
                    </View>
                  </View>

                  {summary?.budgetPaise !== undefined && summary.unallocatedPaise !== undefined && (
                    <View style={styles.heroBudgetStrip}>
                      <View>
                        <Text style={styles.heroMetricLabel}>AMOUNT IN</Text>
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
                {allNoteEntries.length > 0 && (selectionMode ? (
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
                          <ActivityIndicator size="small" color={theme.surface} />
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
                        { key: 'ALL', label: `All (${allNoteEntries.length})` },
                        {
                          key: 'PENDING',
                          label: `Pending (${allNoteEntries.filter((e) => e.status === 'PENDING').length})`,
                        },
                        {
                          key: 'PAID',
                          label: `Paid (${allNoteEntries.filter((e) => e.status === 'PAID').length})`,
                        },
                      ] as { key: StatusFilter; label: string }[]
                    ).map(({ key, label }) => {
                      const active = statusFilter === key;
                      return (
                        <Pressable
                          key={key}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                          onPress={() => setStatusFilter(key)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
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
              <Text style={styles.emptyIconText}>
                {allNoteEntries.length === 0 ? currency.symbol : '✓'}
              </Text>
            </View>
            <Text style={styles.emptyTitle}>
              {allNoteEntries.length === 0
                ? 'No items in this note'
                : `No ${statusFilter.toLowerCase()} items`}
            </Text>
            <Text style={styles.emptyBody}>
              {allNoteEntries.length === 0
                ? currency.code === 'INR'
                  ? 'Tap the + button below to add an expense, bill, or UPI payment.'
                  : 'Tap the + button below to add an expense, bill, or payment.'
                : 'Switch filter tabs above to view other items in this note.'}
            </Text>
            {allNoteEntries.length === 0 && (
              <Pressable
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                onPress={openCreateForm}
              >
                <Text style={styles.primaryText}>+ Add first item</Text>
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
        <Text style={styles.floatingButtonText}>+</Text>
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
      backgroundColor: theme.canvas,
    },
    container: {
      paddingHorizontal: 18,
      paddingTop: 14,
      paddingBottom: 112,
      gap: 12,
    },
    headerStack: {
      gap: 14,
      marginBottom: 4,
    },
    headerShareButton: {
      padding: 6,
    },

    /* Hero Summary Card */
    heroCard: {
      backgroundColor: theme.pine,
      borderRadius: 18,
      padding: 18,
      gap: 14,
      ...Platform.select({
        ios: {
          shadowColor: theme.pine,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.22,
          shadowRadius: 12,
        },
        android: {
          elevation: 4,
        },
      }),
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    heroEyebrow: {
      color: theme.surface,
      opacity: 0.75,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.9,
    },
    heroTotal: {
      color: theme.surface,
      fontSize: 28,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.6,
      marginTop: 4,
    },
    heroCountPill: {
      backgroundColor: 'rgba(255,255,255,0.16)',
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    heroCountText: {
      color: theme.surface,
      fontSize: 11,
      fontWeight: '700',
    },
    progressTrack: {
      height: 6,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: theme.surface,
      borderRadius: 3,
    },
    heroMetricsRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    heroMetricBlock: {
      flex: 1,
      minWidth: 0,
    },
    heroMetricRight: {
      alignItems: 'flex-end',
    },
    heroMetricDivider: {
      width: 1,
      height: 28,
      backgroundColor: 'rgba(255,255,255,0.2)',
      marginHorizontal: 12,
    },
    heroMetricLabel: {
      color: theme.surface,
      opacity: 0.72,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.7,
    },
    heroMetricValue: {
      color: theme.surface,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    heroBudgetStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: 'rgba(255,255,255,0.18)',
      gap: 10,
    },
    heroBudgetValue: {
      color: theme.surface,
      fontSize: 14,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      marginTop: 2,
    },
    heroBudgetPill: {
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderRadius: 12,
      paddingHorizontal: 11,
      paddingVertical: 5,
    },
    heroBudgetPillOver: {
      backgroundColor: theme.dangerSoft,
    },
    heroBudgetPillText: {
      color: theme.sand,
      fontSize: 12,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    heroBudgetPillTextOver: {
      color: theme.danger,
    },

    /* Filter Pills */
    filterRow: {
      flexDirection: 'row',
      gap: 8,
    },
    filterPill: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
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

    /* Selection Card */
    selectionCard: {
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.pine,
      borderRadius: 16,
      padding: 12,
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
    },
    bulkActionsRow: {
      flexDirection: 'row',
      gap: 8,
    },
    bulkPaidButton: {
      flex: 1,
      backgroundColor: theme.paid,
      borderRadius: 10,
      minHeight: 36,
      justifyContent: 'center',
      alignItems: 'center',
    },
    bulkPaidText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 12,
    },
    bulkPendingButton: {
      flex: 1,
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: 10,
      minHeight: 36,
      justifyContent: 'center',
      alignItems: 'center',
    },
    bulkPendingText: {
      color: theme.ink,
      fontWeight: '700',
      fontSize: 12,
    },
    bulkDeleteButton: {
      flex: 1,
      backgroundColor: theme.danger,
      borderRadius: 10,
      minHeight: 36,
      justifyContent: 'center',
      alignItems: 'center',
    },
    bulkDeleteText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 12,
    },

    /* Floating Action Button */
    floatingButton: {
      position: 'absolute',
      right: 20,
      bottom: 24,
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: theme.pine,
      alignItems: 'center',
      justifyContent: 'center',
      ...Platform.select({
        ios: {
          shadowColor: theme.pine,
          shadowOpacity: 0.32,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 5 },
        },
        android: {
          elevation: 6,
        },
      }),
    },
    fabPressed: {
      opacity: 0.88,
      transform: [{ scale: 0.94 }],
    },
    floatingButtonText: {
      color: theme.surface,
      fontSize: 32,
      fontWeight: '400',
      lineHeight: 36,
      marginTop: -2,
    },

    primaryButton: {
      backgroundColor: theme.pine,
      paddingHorizontal: 20,
      minHeight: 44,
      minWidth: 104,
      borderRadius: 12,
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

    /* Empty & Not Found States */
    notFoundWrapper: {
      flex: 1,
      padding: 20,
      justifyContent: 'center',
    },
    emptyState: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 24,
      paddingVertical: 36,
      alignItems: 'center',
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
    emptyIconText: {
      fontSize: 24,
      fontWeight: '700',
      color: theme.pine,
    },
    emptyTitle: {
      color: theme.ink,
      fontWeight: '800',
      fontSize: 19,
      letterSpacing: -0.3,
    },
    emptyBody: {
      color: theme.muted,
      fontSize: 13,
      lineHeight: 20,
      textAlign: 'center',
      marginBottom: 4,
    },
  });