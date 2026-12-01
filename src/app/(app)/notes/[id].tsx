import { AnimatedModal } from '@/components/animated-modal';
import { EntryItem } from '@/components/entry-item';
import { UpiAppPicker } from '@/components/upi-app-picker';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { formatCurrency, getNoteSummary, getSavedUpiIds, sortEntries, toPaise } from '@/lib/finance';
import { detectInstalledUpiApps, openUpiPayment, openUpiPaymentWithApp, UpiApp } from '@/lib/upi';
import { MoneyEntry } from '@/types/finance';
import { Feather } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type StatusFilter = 'ALL' | 'PENDING' | 'PAID';

const QUICK_PRESETS = [500, 1000, 5000];

export default function NoteDetailScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    notes,
    entries,
    createEntry,
    updateEntry,
    deleteEntry,
    deleteEntries,
    setEntriesPaidStatus,
    togglePaidStatus,
  } = useAppData();

  const note = useMemo(() => notes.find((item) => item.id === id), [notes, id]);

  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [recipientUpiId, setRecipientUpiId] = useState('');
  const [isUpiDropdownOpen, setUpiDropdownOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formMode, setFormMode] = useState<'create' | 'edit' | 'clone'>('create');
  const [isFormOpen, setFormOpen] = useState(false);
  const [isSubmitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [selectedEntryIds, setSelectedEntryIds] = useState<Set<string>>(() => new Set());
  const [isApplyingBulk, setApplyingBulk] = useState(false);

  const [payingEntry, setPayingEntry] = useState<MoneyEntry | null>(null);
  const [upiApps, setUpiApps] = useState<UpiApp[]>([]);
  const [detectingApps, setDetectingApps] = useState(false);

  const entryTitleInputRef = useRef<TextInput>(null);
  const amountInputRef = useRef<TextInput>(null);
  const upiInputRef = useRef<TextInput>(null);

  const selectionMode = selectedEntryIds.size > 0;

  useEffect(() => {
    if (!isFormOpen) return;
    const focusTimer = setTimeout(() => entryTitleInputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [isFormOpen]);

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

  const savedUpiIds = useMemo(() => getSavedUpiIds(entries), [entries]);

  const filteredUpiIds = useMemo(() => {
    const query = recipientUpiId.trim().toLowerCase();
    if (!query) return savedUpiIds;
    const exactMatch = savedUpiIds.some((upi) => upi.toLowerCase() === query);
    if (exactMatch) return savedUpiIds;
    return savedUpiIds.filter((upi) => upi.toLowerCase().includes(query));
  }, [savedUpiIds, recipientUpiId]);

  const resetForm = useCallback(() => {
    setTitle('');
    setAmount('');
    setRecipientUpiId('');
    setUpiDropdownOpen(false);
    setEditingEntryId(null);
    setFormMode('create');
  }, []);

  const openCreateForm = useCallback(() => {
    resetForm();
    setFormOpen(true);
  }, [resetForm]);

  const closeForm = useCallback(() => {
    if (isSubmitting) return;
    resetForm();
    setFormOpen(false);
  }, [isSubmitting, resetForm]);

  const handleSubmit = useCallback(async () => {
    if (!note || isSubmitting) return;
    const parsedAmount = toPaise(amount);

    if (!title.trim()) {
      Alert.alert('Title required', 'Enter an item title before saving.');
      return;
    }
    if (parsedAmount <= 0) {
      Alert.alert('Invalid amount', 'Amount must be greater than zero.');
      return;
    }

    const entryFields = {
      noteId: note.id,
      title: title.trim(),
      amountPaise: parsedAmount,
      recipientUpiId: recipientUpiId.trim() || undefined,
    };

    setSubmitting(true);
    try {
      if (editingEntryId) {
        await updateEntry(editingEntryId, entryFields);
      } else {
        await createEntry({
          ...entryFields,
          status: 'PENDING',
          paymentReference: undefined,
          paidAt: undefined,
        });
      }
      resetForm();
      setFormOpen(false);
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }, [note, isSubmitting, amount, title, recipientUpiId, editingEntryId, updateEntry, createEntry, resetForm]);

  const handleEditEntry = useCallback((entry: MoneyEntry) => {
    setFormMode('edit');
    setEditingEntryId(entry.id);
    setTitle(entry.title);
    setAmount((entry.amountPaise / 100).toFixed(2));
    setRecipientUpiId(entry.recipientUpiId ?? '');
    setFormOpen(true);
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
    setFormMode('clone');
    setEditingEntryId(null);
    setTitle(entry.title);
    setAmount((entry.amountPaise / 100).toFixed(2));
    setRecipientUpiId(entry.recipientUpiId ?? '');
    setFormOpen(true);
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
      const didOpen = await openUpiPayment(entry, note?.title ?? 'Money Tracker');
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
      const didOpen = await openUpiPaymentWithApp(payingEntry, note?.title ?? 'Money Tracker', app);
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
    },
    [selectionMode, toggleEntrySelection],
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
        onEdit={() => handleEditEntry(entry)}
        onDelete={() => handleDeleteEntry(entry.id)}
        onClone={() => handleCloneEntry(entry)}
        onPay={() => handlePay(entry)}
        onMarkPaid={() => handleMarkPaid(entry)}
        onMarkPending={() => handleMarkPending(entry)}
        onPress={() => handleEntryPress(entry)}
        onLongPress={() => startEntrySelection(entry.id)}
        selected={selectedEntryIds.has(entry.id)}
        selectionMode={selectionMode}
      />
    ),
    [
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
    ],
  );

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
      <Stack.Screen options={{ title: note.title }} />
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
            {allNoteEntries.length > 0 && (
              <>
                {/* Hero Ledger Summary Card */}
                <View style={styles.heroCard}>
                  <View style={styles.heroTopRow}>
                    <View>
                      <Text style={styles.heroEyebrow}>TOTAL TRACKED</Text>
                      <Text style={styles.heroTotal} numberOfLines={1} adjustsFontSizeToFit>
                        {formatCurrency(summary?.totalPaise ?? 0)}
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
                        {formatCurrency(summary?.paidPaise ?? 0)}
                      </Text>
                    </View>

                    <View style={styles.heroMetricDivider} />

                    <View style={[styles.heroMetricBlock, styles.heroMetricRight]}>
                      <Text style={styles.heroMetricLabel}>PENDING</Text>
                      <Text style={styles.heroMetricValue} numberOfLines={1}>
                        {formatCurrency(summary?.pendingPaise ?? 0)}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Status Filter Bar vs Selection Toolbar */}
                {selectionMode ? (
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
                )}
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyIconText}>{allNoteEntries.length === 0 ? '₹' : '✓'}</Text>
            </View>
            <Text style={styles.emptyTitle}>
              {allNoteEntries.length === 0
                ? 'No items in this note'
                : `No ${statusFilter.toLowerCase()} items`}
            </Text>
            <Text style={styles.emptyBody}>
              {allNoteEntries.length === 0
                ? 'Tap the + button below to add an expense, bill, or UPI payment.'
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

      <AnimatedModal visible={isFormOpen} onClose={closeForm}>
        <EntryFormHeader mode={formMode} onClose={closeForm} />
        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={styles.modalContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>ITEM NAME</Text>
            <TextInput
              ref={entryTitleInputRef}
              value={title}
              onChangeText={setTitle}
              onFocus={() => setUpiDropdownOpen(false)}
              placeholder="e.g. Electricity Bill, Dinner split…"
              placeholderTextColor={theme.quiet}
              style={styles.input}
              returnKeyType="next"
              onSubmitEditing={() => amountInputRef.current?.focus()}
              editable={!isSubmitting}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>AMOUNT (₹)</Text>
            <TextInput
              ref={amountInputRef}
              value={amount}
              onChangeText={setAmount}
              onFocus={() => setUpiDropdownOpen(false)}
              placeholder="0.00"
              keyboardType="decimal-pad"
              placeholderTextColor={theme.quiet}
              style={[styles.input, styles.amountInput]}
              returnKeyType="next"
              onSubmitEditing={() => upiInputRef.current?.focus()}
              editable={!isSubmitting}
            />
            <View style={styles.quickAmountRow}>
              {QUICK_PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  style={({ pressed }) => [styles.quickAmountButton, pressed && styles.pressed]}
                  onPress={() => {
                    const nextPaise = toPaise(amount) + preset * 100;
                    setAmount((nextPaise / 100).toString());
                  }}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${preset} rupees to amount`}
                >
                  <Text style={styles.quickAmountText}>+₹{preset.toLocaleString('en-IN')}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>RECIPIENT UPI ID (OPTIONAL)</Text>
            <View style={styles.upiInputRow}>
              <TextInput
                ref={upiInputRef}
                value={recipientUpiId}
                onChangeText={(text) => {
                  setRecipientUpiId(text);
                  if (savedUpiIds.length > 0) setUpiDropdownOpen(true);
                }}
                onFocus={() => {
                  if (savedUpiIds.length > 0) setUpiDropdownOpen(true);
                }}
                placeholder="name@upi"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholderTextColor={theme.quiet}
                style={styles.upiInput}
                returnKeyType="done"
                onSubmitEditing={() => {
                  setUpiDropdownOpen(false);
                  void handleSubmit();
                }}
                editable={!isSubmitting}
              />
              {recipientUpiId.length > 0 && !isSubmitting && (
                <Pressable
                  style={styles.upiIconButton}
                  onPress={() => {
                    setRecipientUpiId('');
                    if (savedUpiIds.length > 0) setUpiDropdownOpen(true);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Clear UPI ID"
                >
                  <Feather name="x" size={16} color={theme.muted} />
                </Pressable>
              )}
              {savedUpiIds.length > 0 && (
                <Pressable
                  style={styles.upiIconButton}
                  onPress={() => setUpiDropdownOpen((open) => !open)}
                  disabled={isSubmitting}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={isUpiDropdownOpen ? 'Hide saved UPI IDs' : 'Show saved UPI IDs'}
                >
                  <Feather
                    name={isUpiDropdownOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={theme.muted}
                  />
                </Pressable>
              )}
            </View>

            {isUpiDropdownOpen && filteredUpiIds.length > 0 && (
              <View style={styles.upiDropdown}>
                <ScrollView
                  style={styles.upiDropdownScroll}
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                >
                  {filteredUpiIds.map((upi, index) => {
                    const isSelected = upi.toLowerCase() === recipientUpiId.trim().toLowerCase();
                    return (
                      <Pressable
                        key={upi}
                        style={({ pressed }) => [
                          styles.upiOption,
                          index > 0 && styles.upiOptionBorder,
                          isSelected && styles.upiOptionSelected,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          setRecipientUpiId(upi);
                          setUpiDropdownOpen(false);
                          upiInputRef.current?.blur();
                        }}
                        disabled={isSubmitting}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                      >
                        <Text
                          style={[styles.upiOptionText, isSelected && styles.upiOptionTextSelected]}
                          numberOfLines={1}
                        >
                          {upi}
                        </Text>
                        {isSelected && <Feather name="check" size={15} color={theme.pine} />}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.formActions}>
            <Pressable
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              onPress={closeForm}
              disabled={isSubmitting}
            >
              <Text style={styles.secondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                isSubmitting && styles.buttonDisabled,
                pressed && !isSubmitting && styles.pressed,
              ]}
              onPress={() => void handleSubmit()}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={theme.surface} />
              ) : (
                <Text style={styles.primaryText}>
                  {formMode === 'edit' ? 'Save changes' : formMode === 'clone' ? 'Create copy' : 'Add item'}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </AnimatedModal>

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

function EntryFormHeader({ mode, onClose }: { mode: 'create' | 'edit' | 'clone'; onClose: () => void }) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.modalHeader}>
      <Text style={styles.formTitle}>
        {mode === 'edit' ? 'Edit item' : mode === 'clone' ? 'Duplicate item' : 'New item'}
      </Text>
      <Pressable
        style={styles.modalClosePill}
        onPress={onClose}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Close form"
      >
        <Text style={styles.modalClose}>✕</Text>
      </Pressable>
    </View>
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
      marginTop: 2,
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

    /* Modal Form */
    modalScroll: {
      flexGrow: 0,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    modalClosePill: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalClose: {
      color: theme.muted,
      fontSize: 13,
      fontWeight: '700',
    },
    modalContent: {
      gap: 14,
      paddingBottom: 4,
    },
    formTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.4,
    },
    fieldGroup: {
      gap: 6,
    },
    fieldLabel: {
      color: theme.muted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.8,
      marginLeft: 2,
    },
    input: {
      backgroundColor: theme.canvas,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: theme.ink,
    },
    upiInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.canvas,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      paddingLeft: 14,
      paddingRight: 8,
    },
    upiInput: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      color: theme.ink,
    },
    upiIconButton: {
      padding: 6,
      justifyContent: 'center',
      alignItems: 'center',
    },
    upiDropdown: {
      backgroundColor: theme.canvas,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.line,
      overflow: 'hidden',
    },
    upiDropdownScroll: {
      maxHeight: 168,
    },
    upiOption: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 11,
      gap: 8,
    },
    upiOptionBorder: {
      borderTopWidth: 1,
      borderTopColor: theme.line,
    },
    upiOptionSelected: {
      backgroundColor: theme.surfaceSoft,
    },
    upiOptionText: {
      flex: 1,
      fontSize: 14,
      color: theme.ink,
      fontWeight: '500',
    },
    upiOptionTextSelected: {
      color: theme.pine,
      fontWeight: '700',
    },
    amountInput: {
      fontSize: 18,
      fontWeight: '700',
    },
    quickAmountRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 2,
    },
    quickAmountButton: {
      flex: 1,
      minHeight: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
    },
    quickAmountText: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },
    formActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: 10,
      marginTop: 6,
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
    secondaryButton: {
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 16,
      minHeight: 44,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    secondaryText: {
      color: theme.ink,
      fontWeight: '600',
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