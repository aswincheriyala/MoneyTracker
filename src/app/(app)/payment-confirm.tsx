import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency } from '@/lib/finance';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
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

export default function PaymentConfirmScreen() {
  const theme = useMoneyTheme();
  const [currency] = useCurrencyPreference();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { entryId } = useLocalSearchParams<{ entryId: string; returnTo?: string }>();
  const { entries, togglePaidStatus } = useAppData();
  const entry = useMemo(() => entries.find((item) => item.id === entryId), [entries, entryId]);
  const [reference, setReference] = useState('');
  const [submittingChoice, setSubmittingChoice] = useState<'paid' | 'pending' | null>(null);

  const isSubmitting = submittingChoice !== null;

  const confirmPayment = async (didComplete: boolean) => {
    if (!entry || isSubmitting) return;
    setSubmittingChoice(didComplete ? 'paid' : 'pending');
    try {
      await togglePaidStatus(
        entry.id,
        didComplete,
        didComplete ? reference.trim() || undefined : undefined,
      );
      router.back();
    } catch (error) {
      Alert.alert(
        'Unable to update payment status',
        error instanceof Error ? error.message : 'Unknown error',
      );
    } finally {
      setSubmittingChoice(null);
    }
  };

  if (!entry) {
    return (
      <SafeAreaView style={styles.screen} edges={['bottom']}>
        <View style={styles.missingWrap}>
          <View style={styles.card}>
            <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
              <Feather name="help-circle" size={26} color={theme.primaryText} />
            </View>
            <Text style={styles.title}>Entry not found</Text>
            <Text style={styles.subtitle}>
              This item may have been deleted or synced out.
            </Text>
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
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <View style={styles.cardTopAccent} />

            <View style={[styles.iconCircle, { backgroundColor: theme.incomeSoft }]}>
              <Feather name="check-circle" size={28} color={theme.income} />
            </View>

            <View style={styles.headerBlock}>
              <Text style={styles.title}>Did the payment go through?</Text>
              <Text style={styles.amount}>{formatCurrency(entry.amountPaise, currency.code)}</Text>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {entry.title}
              </Text>
              {entry.recipientUpiId ? (
                <View style={styles.upiPill}>
                  <Feather name="at-sign" size={12} color={theme.info} />
                  <Text style={styles.upiText} numberOfLines={1}>
                    {entry.recipientUpiId}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>UTR / REFERENCE (OPTIONAL)</Text>
              <View style={styles.inputRow}>
                <Feather name="hash" size={15} color={theme.textTertiary} />
                <TextInput
                  value={reference}
                  onChangeText={setReference}
                  placeholder="Enter transaction ID"
                  placeholderTextColor={theme.textTertiary}
                  style={styles.input}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  returnKeyType="done"
                  editable={!isSubmitting}
                />
                {reference.length > 0 && !isSubmitting && (
                  <Pressable
                    onPress={() => setReference('')}
                    hitSlop={6}
                    style={styles.clearButton}
                    accessibilityRole="button"
                    accessibilityLabel="Clear reference"
                  >
                    <Feather name="x" size={15} color={theme.textSecondary} />
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.buttonGroup}>
              <Pressable
                style={({ pressed }) => [
                  styles.paidButton,
                  isSubmitting && styles.buttonDisabled,
                  pressed && !isSubmitting && styles.pressed,
                ]}
                onPress={() => void confirmPayment(true)}
                disabled={isSubmitting}
                accessibilityRole="button"
              >
                {submittingChoice === 'paid' ? (
                  <ActivityIndicator size="small" color={theme.onIncomeAction} />
                ) : (
                  <>
                    <Feather name="check" size={16} color={theme.onIncomeAction} />
                    <Text style={styles.paidButtonText}>Yes, mark as paid</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.secondaryButton,
                  isSubmitting && styles.buttonDisabled,
                  pressed && !isSubmitting && styles.pressed,
                ]}
                onPress={() => void confirmPayment(false)}
                disabled={isSubmitting}
                accessibilityRole="button"
              >
                {submittingChoice === 'pending' ? (
                  <ActivityIndicator size="small" color={theme.textPrimary} />
                ) : (
                  <Text style={styles.secondaryText}>No, keep pending</Text>
                )}
              </Pressable>
            </View>
          </View>
        </ScrollView>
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
    scrollContent: {
      flexGrow: 1,
      justifyContent: 'center',
      padding: 20,
    },
    missingWrap: {
      flex: 1,
      justifyContent: 'center',
      padding: 20,
    },
    card: {
      backgroundColor: theme.elevatedSurface,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
      padding: 24,
      gap: 20,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      overflow: 'hidden',
      ...getCardElevation(theme, 'hero'),
    },
    cardTopAccent: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 4,
      backgroundColor: theme.income,
      experimental_backgroundImage: theme.gradients.progressIncome,
    },
    iconCircle: {
      width: 58,
      height: 58,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      marginTop: 4,
    },
    headerBlock: {
      alignItems: 'center',
      gap: 6,
    },
    title: {
      fontSize: 21,
      fontWeight: '800',
      color: theme.textPrimary,
      textAlign: 'center',
      letterSpacing: -0.3,
    },
    subtitle: {
      color: theme.textSecondary,
      fontSize: 13.5,
      textAlign: 'center',
      lineHeight: 20,
    },
    amount: {
      fontSize: 36,
      fontWeight: '800',
      color: theme.primaryText,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.9,
      marginTop: 4,
    },
    itemTitle: {
      color: theme.textPrimary,
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'center',
    },
    upiPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.infoSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 11,
      paddingVertical: 5,
      marginTop: 2,
    },
    upiText: {
      color: theme.info,
      fontSize: 12.5,
      fontWeight: '700',
    },
    fieldGroup: {
      gap: 7,
    },
    fieldLabel: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.8,
      marginLeft: 2,
    },
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: theme.inputBg,
      borderRadius: Radii.md,
      borderWidth: 1,
      borderColor: theme.inputBorder,
      paddingHorizontal: 14,
    },
    input: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      fontWeight: '600',
      color: theme.textPrimary,
    },
    clearButton: {
      padding: 6,
    },
    buttonGroup: {
      gap: 10,
    },
    primaryButton: {
      minHeight: 52,
      backgroundColor: theme.primary,
      paddingHorizontal: 18,
      borderRadius: Radii.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    paidButton: {
      flexDirection: 'row',
      gap: 8,
      minHeight: 52,
      backgroundColor: theme.incomeActionBg,
      paddingHorizontal: 18,
      borderRadius: Radii.lg,
      alignItems: 'center',
      justifyContent: 'center',
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(52, 245, 165, 0.34)', 12) : {}),
    },
    paidButtonText: {
      color: theme.onIncomeAction,
      fontSize: 15,
      fontWeight: '800',
    },
    primaryText: {
      color: theme.onPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    secondaryButton: {
      minHeight: 48,
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 18,
      borderRadius: Radii.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryText: {
      color: theme.textPrimary,
      fontSize: 14.5,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.86,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
  });
