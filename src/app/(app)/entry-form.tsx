import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { getSavedUpiContacts, toPaise } from '@/lib/finance';
import { EntryStatus } from '@/types/finance';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type FormMode = 'create' | 'edit' | 'clone';

const COLLAPSED_UPI_LIMIT = 5;

function formatInitialAmount(paise: number): string {
  if (paise <= 0) return '';
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

export default function EntryFormScreen() {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { noteId, mode, entryId } = useLocalSearchParams<{
    noteId?: string;
    mode?: string;
    entryId?: string;
  }>();

  const formMode: FormMode = mode === 'edit' ? 'edit' : mode === 'clone' ? 'clone' : 'create';
  const { notes, entries, upiLabels, setUpiLabel, createEntry, updateEntry } = useAppData();

  const note = useMemo(() => notes.find((item) => item.id === noteId), [notes, noteId]);
  const sourceEntry = useMemo(
    () => (entryId ? entries.find((item) => item.id === entryId) : undefined),
    [entries, entryId],
  );

  const [title, setTitle] = useState(() => (sourceEntry ? sourceEntry.title : ''));
  const [amount, setAmount] = useState(() =>
    sourceEntry ? formatInitialAmount(sourceEntry.amountPaise) : '',
  );
  const [statusOverride, setStatusOverride] = useState<EntryStatus | null>(null);
  const status: EntryStatus =
    statusOverride ?? (formMode === 'edit' && sourceEntry ? sourceEntry.status : 'PENDING');
  const [recipientUpiId, setRecipientUpiId] = useState(() => sourceEntry?.recipientUpiId ?? '');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [showAllUpis, setShowAllUpis] = useState(false);
  const [editingUpiKey, setEditingUpiKey] = useState<string | null>(null);
  const [draftUpiLabel, setDraftUpiLabel] = useState('');
  const [focusedField, setFocusedField] = useState<'amount' | 'title' | 'upi' | null>(null);
  const [isSubmitting, setSubmitting] = useState(false);

  const initializedEntryRef = useRef<string | null>(sourceEntry?.id ?? null);
  const titleInputRef = useRef<TextInput>(null);
  const amountInputRef = useRef<TextInput>(null);
  const upiInputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!sourceEntry || initializedEntryRef.current === sourceEntry.id) return;
    initializedEntryRef.current = sourceEntry.id;
    setTitle(sourceEntry.title);
    setAmount(formatInitialAmount(sourceEntry.amountPaise));
    setRecipientUpiId(sourceEntry.recipientUpiId ?? '');
  }, [sourceEntry]);

  useEffect(() => {
    if (formMode !== 'create') return;
    const timer = setTimeout(() => titleInputRef.current?.focus(), 140);
    return () => clearTimeout(timer);
  }, [formMode]);

  const savedUpiContacts = useMemo(
    () => getSavedUpiContacts(entries, upiLabels),
    [entries, upiLabels],
  );

  const trimmedUpiQuery = recipientUpiId.trim().toLowerCase();
  const isExactUpiMatch = useMemo(
    () => savedUpiContacts.some((contact) => contact.upiId.toLowerCase() === trimmedUpiQuery),
    [savedUpiContacts, trimmedUpiQuery],
  );

  const matchingUpiContacts = useMemo(() => {
    if (!trimmedUpiQuery || isExactUpiMatch) return savedUpiContacts;
    return savedUpiContacts.filter(
      (contact) =>
        contact.upiId.toLowerCase().includes(trimmedUpiQuery) ||
        Boolean(contact.label && contact.label.toLowerCase().includes(trimmedUpiQuery)),
    );
  }, [savedUpiContacts, trimmedUpiQuery, isExactUpiMatch]);

  const visibleUpiContacts = useMemo(() => {
    if (showAllUpis || (trimmedUpiQuery && !isExactUpiMatch)) {
      return matchingUpiContacts;
    }
    return matchingUpiContacts.slice(0, COLLAPSED_UPI_LIMIT);
  }, [matchingUpiContacts, showAllUpis, trimmedUpiQuery, isExactUpiMatch]);

  const hasHiddenUpis =
    !showAllUpis &&
    (!trimmedUpiQuery || isExactUpiMatch) &&
    matchingUpiContacts.length > COLLAPSED_UPI_LIMIT;

  const startEditingUpiLabel = useCallback((upiId: string, currentLabel?: string) => {
    setEditingUpiKey(upiId.toLowerCase());
    setDraftUpiLabel(currentLabel ?? '');
  }, []);

  const saveUpiNickname = useCallback(
    async (upiId: string) => {
      try {
        await setUpiLabel(upiId, draftUpiLabel);
        setEditingUpiKey(null);
        setDraftUpiLabel('');
      } catch (error) {
        Alert.alert('Unable to save nickname', error instanceof Error ? error.message : 'Unknown error');
      }
    },
    [draftUpiLabel, setUpiLabel],
  );

  const handleClose = useCallback(() => {
    if (isSubmitting) return;
    router.back();
  }, [isSubmitting]);

  const handleAddPreset = useCallback(
    (preset: number) => {
      const nextPaise = toPaise(amount) + preset * 100;
      setAmount(formatInitialAmount(nextPaise));
      setAmountError(null);
    },
    [amount],
  );

  const handleSubmit = useCallback(async () => {
    if (!note || isSubmitting) return;

    const cleanedTitle = title.trim();
    const parsedAmount = toPaise(amount);
    let hasError = false;

    if (!cleanedTitle) {
      setTitleError('Enter an item name.');
      hasError = true;
    }
    if (parsedAmount <= 0) {
      setAmountError(`Enter an amount greater than ${currency.symbol}0.`);
      hasError = true;
    }
    if (hasError) {
      if (!cleanedTitle) titleInputRef.current?.focus();
      else amountInputRef.current?.focus();
      return;
    }

    const entryFields = {
      noteId: note.id,
      title: cleanedTitle,
      amountPaise: parsedAmount,
      recipientUpiId: recipientUpiId.trim() || undefined,
    };

    const resolvedPaidAt =
      status === 'PAID'
        ? sourceEntry?.status === 'PAID' && sourceEntry.paidAt
          ? sourceEntry.paidAt
          : new Date().toISOString()
        : undefined;

    setSubmitting(true);
    try {
      if (formMode === 'edit' && sourceEntry) {
        await updateEntry(sourceEntry.id, {
          ...entryFields,
          status,
          paidAt: resolvedPaidAt,
          paymentReference: status === 'PAID' ? sourceEntry.paymentReference : undefined,
        });
      } else {
        await createEntry({
          ...entryFields,
          status,
          paymentReference: undefined,
          paidAt: resolvedPaidAt,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }, [
    currency.symbol,
    note,
    isSubmitting,
    title,
    amount,
    recipientUpiId,
    status,
    sourceEntry,
    formMode,
    updateEntry,
    createEntry,
  ]);

  const headerTitle =
    formMode === 'edit' ? 'Edit item' : formMode === 'clone' ? 'Duplicate item' : 'New item';
  const submitLabel =
    formMode === 'edit' ? 'Save changes' : formMode === 'clone' ? 'Create copy' : 'Add item';
  const isPaidSelected = status === 'PAID';

  if (!note || (formMode !== 'create' && !sourceEntry)) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.missingState}>
          <Text style={styles.missingTitle}>Item unavailable</Text>
          <Text style={styles.missingBody}>
            This ledger or entry could not be found. It may have been deleted or synced out.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            onPress={() => router.back()}
          >
            <Text style={styles.primaryText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Modal Header */}
      <View style={styles.header}>
        <Pressable
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          onPress={handleClose}
          disabled={isSubmitting}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Feather name="x" size={18} color={theme.textPrimary} />
        </Pressable>

        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <View style={styles.ledgerTag}>
            <Feather name="layers" size={11} color={theme.primaryText} />
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {note.title}
            </Text>
          </View>
        </View>

        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Status Mode Selector */}
          <View style={styles.statusSelectorRow} accessibilityRole="radiogroup">
            <Pressable
              style={[
                styles.statusOption,
                status === 'PENDING' && styles.statusOptionPendingActive,
              ]}
              onPress={() => setStatusOverride('PENDING')}
              accessibilityRole="radio"
              accessibilityState={{ checked: status === 'PENDING' }}
            >
              <View
                style={[
                  styles.statusOptionIcon,
                  {
                    backgroundColor:
                      status === 'PENDING' ? theme.expense : theme.surfaceSoft,
                  },
                ]}
              >
                <Feather
                  name="clock"
                  size={14}
                  color={status === 'PENDING' ? theme.onPrimary : theme.textSecondary}
                />
              </View>
              <Text
                style={[
                  styles.statusOptionLabel,
                  status === 'PENDING' && { color: theme.expense },
                ]}
              >
                Expense Due
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.statusOption,
                isPaidSelected && styles.statusOptionPaidActive,
              ]}
              onPress={() => setStatusOverride('PAID')}
              accessibilityRole="radio"
              accessibilityState={{ checked: isPaidSelected }}
            >
              <View
                style={[
                  styles.statusOptionIcon,
                  {
                    backgroundColor: isPaidSelected ? theme.incomeActionBg : theme.surfaceSoft,
                  },
                ]}
              >
                <Feather
                  name="check"
                  size={14}
                  color={isPaidSelected ? theme.onIncomeAction : theme.textSecondary}
                />
              </View>
              <Text
                style={[
                  styles.statusOptionLabel,
                  isPaidSelected && { color: theme.income },
                ]}
              >
                Settled / Paid
              </Text>
            </Pressable>
          </View>

          {/* Terminal Hero Amount Card */}
          <View
            style={[
              styles.amountCard,
              isPaidSelected ? styles.amountCardPaid : styles.amountCardPending,
              focusedField === 'amount' &&
                (isPaidSelected ? styles.amountCardFocusedPaid : styles.amountCardFocusedPrimary),
              amountError && styles.cardError,
            ]}
          >
            <View style={styles.amountHeaderRow}>
              <Text
                style={[
                  styles.sectionLabel,
                  { color: isPaidSelected ? theme.income : theme.expense },
                ]}
              >
                AMOUNT ({currency.code})
              </Text>
              {amount.length > 0 && !isSubmitting && (
                <Pressable
                  onPress={() => {
                    setAmount('');
                    setAmountError(null);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Clear amount"
                >
                  <Text style={styles.clearLink}>Clear</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.amountInputRow}>
              <View
                style={[
                  styles.currencyBadge,
                  {
                    backgroundColor: isPaidSelected ? theme.incomeSoft : theme.expenseSoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.currencyPrefix,
                    { color: isPaidSelected ? theme.income : theme.expense },
                  ]}
                >
                  {currency.symbol}
                </Text>
              </View>
              <TextInput
                ref={amountInputRef}
                value={amount}
                onChangeText={(text) => {
                  setAmount(text);
                  if (amountError) setAmountError(null);
                }}
                onFocus={() => setFocusedField('amount')}
                onBlur={() => setFocusedField((prev) => (prev === 'amount' ? null : prev))}
                placeholder="0"
                keyboardType="decimal-pad"
                placeholderTextColor={theme.textTertiary}
                style={styles.heroAmountInput}
                returnKeyType="next"
                onSubmitEditing={() => {
                  if (currency.code === 'INR' || recipientUpiId.trim()) {
                    upiInputRef.current?.focus();
                  } else {
                    void handleSubmit();
                  }
                }}
                editable={!isSubmitting}
                accessibilityLabel={`Amount in ${currency.name}`}
              />
            </View>

            {amountError && <Text style={styles.errorText}>{amountError}</Text>}

            <View style={styles.presetRow}>
              {currency.presets.map((preset) => (
                <Pressable
                  key={preset}
                  style={({ pressed }) => [styles.presetChip, pressed && styles.pressed]}
                  onPress={() => handleAddPreset(preset)}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={`Add ${preset} ${currency.code}`}
                >
                  <Text style={styles.presetChipText}>
                    +{currency.symbol}
                    {preset.toLocaleString(currency.locale)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Item Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>DESCRIPTION / ITEM</Text>
            <View
              style={[
                styles.inputBox,
                focusedField === 'title' && styles.inputBoxFocused,
                titleError && styles.cardError,
              ]}
            >
              <View style={[styles.leadingBadge, { backgroundColor: theme.primarySoft }]}>
                <Feather name="tag" size={14} color={theme.primaryText} />
              </View>
              <TextInput
                ref={titleInputRef}
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  if (titleError) setTitleError(null);
                }}
                onFocus={() => setFocusedField('title')}
                onBlur={() => setFocusedField((prev) => (prev === 'title' ? null : prev))}
                placeholder="e.g. Electricity Bill, Dinner split…"
                placeholderTextColor={theme.textTertiary}
                style={styles.textInput}
                returnKeyType="next"
                onSubmitEditing={() => amountInputRef.current?.focus()}
                editable={!isSubmitting}
                accessibilityLabel="Item name"
              />
              {title.length > 0 && !isSubmitting && (
                <Pressable
                  style={styles.inlineIconButton}
                  onPress={() => {
                    setTitle('');
                    setTitleError(null);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Clear item name"
                >
                  <Feather name="x" size={15} color={theme.textSecondary} />
                </Pressable>
              )}
            </View>
            {titleError && <Text style={styles.errorText}>{titleError}</Text>}
          </View>

          {/* Recipient UPI ID + Saved Contacts */}
          {(currency.code === 'INR' || Boolean(recipientUpiId.trim())) && (
            <View style={styles.fieldGroup}>
              <Text style={styles.sectionLabel}>UPI PAYMENT HANDLE (OPTIONAL)</Text>
              <View
                style={[
                  styles.inputBox,
                  focusedField === 'upi' && styles.inputBoxFocusedCyan,
                ]}
              >
                <View style={[styles.leadingBadge, { backgroundColor: theme.infoSoft }]}>
                  <Feather name="at-sign" size={14} color={theme.info} />
                </View>
                <TextInput
                  ref={upiInputRef}
                  value={recipientUpiId}
                  onChangeText={setRecipientUpiId}
                  onFocus={() => setFocusedField('upi')}
                  onBlur={() => setFocusedField((prev) => (prev === 'upi' ? null : prev))}
                  placeholder="name@upi"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  placeholderTextColor={theme.textTertiary}
                  style={styles.textInput}
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  editable={!isSubmitting}
                  accessibilityLabel="Recipient UPI ID"
                />
                {recipientUpiId.length > 0 && !isSubmitting && (
                  <Pressable
                    style={styles.inlineIconButton}
                    onPress={() => setRecipientUpiId('')}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Clear UPI ID"
                  >
                    <Feather name="x" size={15} color={theme.textSecondary} />
                  </Pressable>
                )}
              </View>

              {savedUpiContacts.length > 0 ? (
                <View style={styles.savedUpiSection}>
                  <View style={styles.savedUpiHeader}>
                    <Text style={styles.savedUpiHeading}>
                      {trimmedUpiQuery && !isExactUpiMatch ? 'MATCHING SAVED UPI IDS' : 'SAVED UPI CONTACTS'}
                    </Text>
                    {hasHiddenUpis && (
                      <Pressable onPress={() => setShowAllUpis(true)} hitSlop={6}>
                        <Text style={styles.showAllLink}>Show all ({matchingUpiContacts.length})</Text>
                      </Pressable>
                    )}
                  </View>

                  {visibleUpiContacts.length > 0 ? (
                    <View style={styles.savedUpiCard}>
                      {visibleUpiContacts.map((contact, index) => {
                        const upiKey = contact.upiId.toLowerCase();
                        const isSelected = upiKey === trimmedUpiQuery;
                        const isEditingThis = editingUpiKey === upiKey;
                        const initials = (contact.label || contact.upiId).slice(0, 1).toUpperCase();
                        const avatarColor = theme.chartPalette[index % theme.chartPalette.length];

                        if (isEditingThis) {
                          return (
                            <View
                              key={contact.upiId}
                              style={[styles.upiEditRow, index > 0 && styles.upiRowBorder]}
                            >
                              <View style={styles.upiEditCopy}>
                                <Text style={styles.upiEditHandle} numberOfLines={1}>
                                  {contact.upiId}
                                </Text>
                                <TextInput
                                  value={draftUpiLabel}
                                  onChangeText={setDraftUpiLabel}
                                  placeholder="Nickname (e.g. Ravi · Landlord)"
                                  placeholderTextColor={theme.textTertiary}
                                  style={styles.upiEditInput}
                                  autoFocus
                                  returnKeyType="done"
                                  onSubmitEditing={() => void saveUpiNickname(contact.upiId)}
                                />
                              </View>
                              <Pressable
                                style={styles.upiActionIcon}
                                onPress={() => {
                                  setEditingUpiKey(null);
                                  setDraftUpiLabel('');
                                }}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel="Cancel nickname edit"
                              >
                                <Feather name="x" size={15} color={theme.textSecondary} />
                              </Pressable>
                              <Pressable
                                style={styles.upiSaveIcon}
                                onPress={() => void saveUpiNickname(contact.upiId)}
                                hitSlop={6}
                                accessibilityRole="button"
                                accessibilityLabel="Save nickname"
                              >
                                <Feather name="check" size={15} color={theme.onPrimary} />
                              </Pressable>
                            </View>
                          );
                        }

                        return (
                          <Pressable
                            key={contact.upiId}
                            style={({ pressed }) => [
                              styles.upiRow,
                              index > 0 && styles.upiRowBorder,
                              isSelected && styles.upiRowSelected,
                              pressed && styles.pressed,
                            ]}
                            onPress={() => {
                              setRecipientUpiId(contact.upiId);
                              upiInputRef.current?.blur();
                            }}
                            disabled={isSubmitting}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                          >
                            <View
                              style={[
                                styles.upiBadgeIcon,
                                { backgroundColor: isSelected ? theme.primary : avatarColor },
                              ]}
                            >
                              {isSelected ? (
                                <Feather name="check" size={13} color={theme.onPrimary} />
                              ) : (
                                <Text style={styles.upiInitialText}>{initials}</Text>
                              )}
                            </View>
                            <View style={styles.upiRowCopy}>
                              {contact.label ? (
                                <>
                                  <Text
                                    style={[styles.upiRowText, isSelected && styles.upiRowTextSelected]}
                                    numberOfLines={1}
                                  >
                                    {contact.label}
                                  </Text>
                                  <Text style={styles.upiRowHandle} numberOfLines={1}>
                                    {contact.upiId}
                                  </Text>
                                </>
                              ) : (
                                <Text
                                  style={[styles.upiRowText, isSelected && styles.upiRowTextSelected]}
                                  numberOfLines={1}
                                >
                                  {contact.upiId}
                                </Text>
                              )}
                            </View>
                            <Pressable
                              style={styles.upiActionIcon}
                              onPress={(event) => {
                                event.stopPropagation();
                                startEditingUpiLabel(
                                  contact.upiId,
                                  contact.hasCustomLabel ? contact.label : undefined,
                                );
                              }}
                              hitSlop={6}
                              accessibilityRole="button"
                              accessibilityLabel={`Edit nickname for ${contact.upiId}`}
                            >
                              <Feather name="edit-2" size={13} color={theme.textSecondary} />
                            </Pressable>
                            {!isSelected && (
                              <View style={styles.usePill}>
                                <Text style={styles.useLabel}>Use</Text>
                              </View>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <Text style={styles.helperText}>
                      New UPI ID — it will be saved automatically for future items.
                    </Text>
                  )}
                </View>
              ) : (
                <Text style={styles.helperText}>
                  Saved UPI handles appear here for quick one-tap reuse.
                </Text>
              )}
            </View>
          )}
        </ScrollView>

        {/* Pinned Footer CTA */}
        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              isPaidSelected && styles.primaryButtonPaid,
              isSubmitting && styles.buttonDisabled,
              pressed && !isSubmitting && styles.pressed,
            ]}
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <ActivityIndicator
                size="small"
                color={isPaidSelected ? theme.onIncomeAction : theme.onPrimary}
              />
            ) : (
              <Text style={[styles.primaryText, isPaidSelected && styles.primaryTextPaid]}>
                {submitLabel}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },
    flex: {
      flex: 1,
    },

    /* Top Header */
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.divider,
    },
    closeButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.divider,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitleBlock: {
      flex: 1,
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 10,
    },
    headerTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.2,
    },
    ledgerTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: Radii.pill,
      maxWidth: 200,
    },
    headerSubtitle: {
      fontSize: 11,
      color: theme.primaryText,
      fontWeight: '700',
    },
    headerSpacer: {
      width: 36,
    },

    scrollContent: {
      padding: 18,
      gap: 16,
      paddingBottom: 28,
    },

    /* Status Selector */
    statusSelectorRow: {
      flexDirection: 'row',
      gap: 10,
    },
    statusOption: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      backgroundColor: theme.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    statusOptionPendingActive: {
      backgroundColor: theme.expenseSoft,
      borderColor: theme.expenseBorder,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(255, 100, 124, 0.22)', 10) : {}),
    },
    statusOptionPaidActive: {
      backgroundColor: theme.incomeSoft,
      borderColor: theme.incomeBorder,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(52, 245, 165, 0.22)', 10) : {}),
    },
    statusOptionIcon: {
      width: 28,
      height: 28,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusOptionLabel: {
      color: theme.textSecondary,
      fontSize: 13.5,
      fontWeight: '700',
    },

    /* Hero Amount Card */
    amountCard: {
      backgroundColor: theme.surface,
      borderRadius: Radii.hero,
      borderWidth: 1.5,
      padding: 18,
      gap: 12,
      ...getCardElevation(theme, 'card'),
    },
    amountCardPending: {
      borderColor: theme.expenseBorder,
    },
    amountCardPaid: {
      borderColor: theme.incomeBorder,
    },
    amountCardFocusedPrimary: {
      borderColor: theme.primary,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.34)', 14) : {}),
    },
    amountCardFocusedPaid: {
      borderColor: theme.income,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(52, 245, 165, 0.32)', 14) : {}),
    },
    cardError: {
      borderColor: theme.error,
    },
    amountHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    sectionLabel: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.85,
      marginLeft: 2,
    },
    clearLink: {
      color: theme.primaryText,
      fontSize: 12.5,
      fontWeight: '700',
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    currencyBadge: {
      minWidth: 44,
      height: 44,
      paddingHorizontal: 10,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    currencyPrefix: {
      fontSize: 22,
      fontWeight: '800',
    },
    heroAmountInput: {
      flex: 1,
      fontSize: 34,
      fontWeight: '800',
      color: theme.textPrimary,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.8,
      paddingVertical: 4,
    },
    presetRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingTop: 4,
    },
    presetChip: {
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    presetChipText: {
      color: theme.primaryText,
      fontSize: 12.5,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    /* Input Boxes */
    fieldGroup: {
      gap: 7,
    },
    inputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.inputBg,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      paddingHorizontal: 12,
      minHeight: 52,
    },
    inputBoxFocused: {
      borderColor: theme.primary,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.28)', 10) : {}),
    },
    inputBoxFocusedCyan: {
      borderColor: theme.info,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(34, 211, 238, 0.28)', 10) : {}),
    },
    leadingBadge: {
      width: 30,
      height: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textInput: {
      flex: 1,
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '600',
      paddingVertical: 12,
    },
    inlineIconButton: {
      padding: 6,
    },
    errorText: {
      color: theme.error,
      fontSize: 12,
      fontWeight: '600',
      marginLeft: 2,
    },
    helperText: {
      color: theme.textTertiary,
      fontSize: 12,
      marginLeft: 2,
      lineHeight: 17,
    },

    /* Saved UPI Contacts */
    savedUpiSection: {
      gap: 8,
      marginTop: 4,
    },
    savedUpiHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    savedUpiHeading: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    showAllLink: {
      color: theme.primaryText,
      fontSize: 12,
      fontWeight: '700',
    },
    savedUpiCard: {
      backgroundColor: theme.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.divider,
      overflow: 'hidden',
    },
    upiRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    upiRowBorder: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.divider,
    },
    upiRowSelected: {
      backgroundColor: theme.primarySoft,
    },
    upiBadgeIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    upiInitialText: {
      color: theme.onPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    upiRowCopy: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    upiRowText: {
      color: theme.textPrimary,
      fontSize: 14,
      fontWeight: '700',
    },
    upiRowTextSelected: {
      color: theme.primaryText,
    },
    upiRowHandle: {
      color: theme.textSecondary,
      fontSize: 12,
    },
    upiActionIcon: {
      padding: 6,
    },
    usePill: {
      backgroundColor: theme.infoSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    useLabel: {
      color: theme.info,
      fontSize: 11.5,
      fontWeight: '800',
    },
    upiEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      padding: 12,
      backgroundColor: theme.surfaceSoft,
    },
    upiEditCopy: {
      flex: 1,
      gap: 4,
    },
    upiEditHandle: {
      color: theme.textSecondary,
      fontSize: 11.5,
      fontWeight: '600',
    },
    upiEditInput: {
      backgroundColor: theme.surface,
      borderRadius: Radii.sm,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 10,
      paddingVertical: 8,
      color: theme.textPrimary,
      fontSize: 13.5,
    },
    upiSaveIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    /* Missing / Footer */
    missingState: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
      gap: 12,
    },
    missingTitle: {
      color: theme.textPrimary,
      fontSize: 20,
      fontWeight: '800',
    },
    missingBody: {
      color: theme.textSecondary,
      fontSize: 14,
      textAlign: 'center',
      lineHeight: 20,
      maxWidth: 280,
    },
    footer: {
      paddingHorizontal: 18,
      paddingVertical: 12,
      backgroundColor: theme.background,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.divider,
    },
    primaryButton: {
      minHeight: 52,
      backgroundColor: theme.primary,
      borderRadius: Radii.lg,
      alignItems: 'center',
      justifyContent: 'center',
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.38)', 14) : getCardElevation(theme, 'card')),
    },
    primaryButtonPaid: {
      backgroundColor: theme.incomeActionBg,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(52, 245, 165, 0.34)', 14) : {}),
    },
    primaryText: {
      color: theme.onPrimary,
      fontSize: 15.5,
      fontWeight: '800',
    },
    primaryTextPaid: {
      color: theme.onIncomeAction,
    },
    pressed: {
      opacity: 0.86,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
  });
