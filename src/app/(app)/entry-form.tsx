import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { getSavedUpiContacts, toPaise } from '@/lib/finance';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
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
  const [recipientUpiId, setRecipientUpiId] = useState(() => sourceEntry?.recipientUpiId ?? '');
  const [titleError, setTitleError] = useState<string | null>(null);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [showAllUpis, setShowAllUpis] = useState(false);
  const [editingUpiKey, setEditingUpiKey] = useState<string | null>(null);
  const [draftUpiLabel, setDraftUpiLabel] = useState('');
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

  const startEditingUpiLabel = useCallback(
    (upiId: string, currentLabel?: string) => {
      setEditingUpiKey(upiId.toLowerCase());
      setDraftUpiLabel(currentLabel ?? '');
    },
    [],
  );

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

    setSubmitting(true);
    try {
      if (formMode === 'edit' && sourceEntry) {
        await updateEntry(sourceEntry.id, entryFields);
      } else {
        await createEntry({
          ...entryFields,
          status: 'PENDING',
          paymentReference: undefined,
          paidAt: undefined,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert('Save failed', error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setSubmitting(false);
    }
  }, [currency.symbol, note, isSubmitting, title, amount, recipientUpiId, formMode, sourceEntry, updateEntry, createEntry]);

  const headerTitle =
    formMode === 'edit' ? 'Edit item' : formMode === 'clone' ? 'Duplicate item' : 'New item';
  const submitLabel =
    formMode === 'edit' ? 'Save changes' : formMode === 'clone' ? 'Create copy' : 'Add item';

  if (!note || (formMode !== 'create' && !sourceEntry)) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.missingState}>
          <Text style={styles.missingTitle}>Item unavailable</Text>
          <Text style={styles.missingBody}>
            This note or entry could not be found. It may have been deleted or synced out.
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
          <Feather name="x" size={20} color={theme.ink} />
        </Pressable>

        <View style={styles.headerTitleBlock}>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            in {note.title}
          </Text>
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

          {/* Item Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>ITEM NAME</Text>
            <View style={[styles.inputBox, titleError && styles.cardError]}>
              <TextInput
                ref={titleInputRef}
                value={title}
                onChangeText={(text) => {
                  setTitle(text);
                  if (titleError) setTitleError(null);
                }}
                placeholder="e.g. Electricity Bill, Dinner split…"
                placeholderTextColor={theme.quiet}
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
                  <Feather name="x" size={16} color={theme.muted} />
                </Pressable>
              )}
            </View>
            {titleError && <Text style={styles.errorText}>{titleError}</Text>}
          </View>


          {/* Hero Amount Card */}
          <View style={[styles.amountCard, amountError && styles.cardError]}>
            <View style={styles.amountHeaderRow}>
              <Text style={styles.sectionLabel}>AMOUNT</Text>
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
              <Text style={styles.currencyPrefix}>{currency.symbol}</Text>
              <TextInput
                ref={amountInputRef}
                value={amount}
                onChangeText={(text) => {
                  setAmount(text);
                  if (amountError) setAmountError(null);
                }}
                placeholder="0"
                keyboardType="decimal-pad"
                placeholderTextColor={theme.quiet}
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

          {/* Recipient UPI ID + Saved Suggestions (for INR or existing UPI handles) */}
          {(currency.code === 'INR' || Boolean(recipientUpiId.trim())) && (
            <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>RECIPIENT UPI ID (OPTIONAL)</Text>
            <View style={styles.inputBox}>
              <Feather name="at-sign" size={16} color={theme.muted} style={styles.leadingIcon} />
              <TextInput
                ref={upiInputRef}
                value={recipientUpiId}
                onChangeText={setRecipientUpiId}
                placeholder="name@upi"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholderTextColor={theme.quiet}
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
                  <Feather name="x" size={16} color={theme.muted} />
                </Pressable>
              )}
            </View>

            {savedUpiContacts.length > 0 ? (
              <View style={styles.savedUpiSection}>
                <View style={styles.savedUpiHeader}>
                  <Text style={styles.savedUpiHeading}>
                    {trimmedUpiQuery && !isExactUpiMatch ? 'MATCHING SAVED UPI IDS' : 'SAVED UPI IDS'}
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
                                placeholderTextColor={theme.quiet}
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
                              <Feather name="x" size={15} color={theme.muted} />
                            </Pressable>
                            <Pressable
                              style={styles.upiSaveIcon}
                              onPress={() => void saveUpiNickname(contact.upiId)}
                              hitSlop={6}
                              accessibilityRole="button"
                              accessibilityLabel="Save nickname"
                            >
                              <Feather name="check" size={15} color={theme.surface} />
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
                          <View style={[styles.upiBadgeIcon, isSelected && styles.upiBadgeIconSelected]}>
                            <Feather
                              name={isSelected ? 'check' : 'arrow-up-right'}
                              size={14}
                              color={isSelected ? theme.surface : theme.pine}
                            />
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
                            <Feather name="edit-2" size={13} color={theme.muted} />
                          </Pressable>
                          {!isSelected && <Text style={styles.useLabel}>Use</Text>}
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
                Any UPI ID you save will appear here for one-tap reuse in future notes.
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
              isSubmitting && styles.buttonDisabled,
              pressed && !isSubmitting && styles.pressed,
            ]}
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
            accessibilityRole="button"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={theme.surface} />
            ) : (
              <Text style={styles.primaryText}>{submitLabel}</Text>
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
      backgroundColor: theme.canvas,
    },
    flex: {
      flex: 1,
    },

    /* Top Header */
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: theme.line,
      backgroundColor: theme.canvas,
      gap: 12,
    },
    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitleBlock: {
      flex: 1,
      alignItems: 'center',
    },
    headerTitle: {
      color: theme.ink,
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    headerSubtitle: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 1,
    },
    headerSpacer: {
      width: 38,
    },

    /* Scroll Body */
    scrollContent: {
      paddingHorizontal: 18,
      paddingTop: 18,
      paddingBottom: 24,
      gap: 18,
    },
    sectionLabel: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
      marginLeft: 2,
    },

    /* Hero Amount Card */
    amountCard: {
      backgroundColor: theme.surface,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 18,
      gap: 12,
      ...Platform.select({
        ios: {
          shadowColor: theme.ink,
          shadowOpacity: 0.05,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        },
        android: {
          elevation: 2,
        },
      }),
    },
    amountHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    clearLink: {
      color: theme.pine,
      fontSize: 12,
      fontWeight: '700',
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    currencyPrefix: {
      fontSize: 32,
      fontWeight: '800',
      color: theme.pine,
    },
    heroAmountInput: {
      flex: 1,
      fontSize: 36,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.8,
      paddingVertical: 4,
    },
    presetRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 2,
    },
    presetChip: {
      flex: 1,
      minHeight: 36,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.line,
    },
    presetChipText: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },

    /* Inputs */
    fieldGroup: {
      gap: 8,
    },
    inputBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 14,
      minHeight: 50,
    },
    leadingIcon: {
      marginRight: 8,
    },
    textInput: {
      flex: 1,
      fontSize: 15,
      color: theme.ink,
      paddingVertical: 12,
    },
    inlineIconButton: {
      padding: 6,
      marginLeft: 4,
    },
    cardError: {
      borderColor: theme.danger,
    },
    errorText: {
      color: theme.danger,
      fontSize: 12,
      fontWeight: '600',
      marginLeft: 2,
    },
    helperText: {
      color: theme.muted,
      fontSize: 12,
      lineHeight: 17,
      marginLeft: 2,
    },

    /* Saved UPI Suggestions */
    savedUpiSection: {
      gap: 8,
      marginTop: 4,
    },
    savedUpiHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    savedUpiHeading: {
      color: theme.muted,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.7,
      marginLeft: 2,
    },
    showAllLink: {
      color: theme.pine,
      fontSize: 12,
      fontWeight: '700',
    },
    savedUpiCard: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      overflow: 'hidden',
    },
    upiRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 10,
    },
    upiRowBorder: {
      borderTopWidth: 1,
      borderTopColor: theme.line,
    },
    upiRowSelected: {
      backgroundColor: theme.surfaceSoft,
    },
    upiBadgeIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    upiBadgeIconSelected: {
      backgroundColor: theme.pine,
    },
    upiRowCopy: {
      flex: 1,
      minWidth: 0,
      gap: 1,
    },
    upiRowText: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '700',
    },
    upiRowTextSelected: {
      color: theme.pine,
    },
    upiRowHandle: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
    },
    upiActionIcon: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    upiEditRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
      backgroundColor: theme.surfaceSoft,
    },
    upiEditCopy: {
      flex: 1,
      gap: 4,
    },
    upiEditHandle: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '600',
    },
    upiEditInput: {
      backgroundColor: theme.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 10,
      paddingVertical: 7,
      fontSize: 13,
      color: theme.ink,
    },
    upiSaveIcon: {
      width: 28,
      height: 28,
      borderRadius: 9,
      backgroundColor: theme.pine,
      alignItems: 'center',
      justifyContent: 'center',
    },
    useLabel: {
      color: theme.pine,
      fontSize: 12,
      fontWeight: '700',
    },

    /* Pinned Footer */
    footer: {
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 14,
      borderTopWidth: 1,
      borderTopColor: theme.line,
      backgroundColor: theme.canvas,
    },
    primaryButton: {
      backgroundColor: theme.pine,
      minHeight: 52,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    primaryText: {
      color: theme.surface,
      fontSize: 15,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.85,
      transform: [{ scale: 0.99 }],
    },
    buttonDisabled: {
      opacity: 0.55,
    },

    /* Missing State */
    missingState: {
      flex: 1,
      padding: 24,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 12,
    },
    missingTitle: {
      color: theme.ink,
      fontSize: 20,
      fontWeight: '800',
    },
    missingBody: {
      color: theme.muted,
      fontSize: 14,
      textAlign: 'center',
      lineHeight: 20,
      marginBottom: 8,
    },
  });
