import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
            <View style={styles.iconCircle}>
              <Feather name="help-circle" size={24} color={theme.pine} />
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
            <View style={styles.iconCircle}>
              <Feather name="check-circle" size={24} color={theme.pine} />
            </View>

            <View style={styles.headerBlock}>
              <Text style={styles.title}>Did the payment go through?</Text>
              <Text style={styles.amount}>{formatCurrency(entry.amountPaise, currency.code)}</Text>
              <Text style={styles.itemTitle} numberOfLines={2}>
                {entry.title}
              </Text>
              {entry.recipientUpiId ? (
                <View style={styles.upiPill}>
                  <Feather name="at-sign" size={12} color={theme.muted} />
                  <Text style={styles.upiText} numberOfLines={1}>
                    {entry.recipientUpiId}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>UTR / REFERENCE (OPTIONAL)</Text>
              <View style={styles.inputRow}>
                <TextInput
                  value={reference}
                  onChangeText={setReference}
                  placeholder="Enter transaction ID"
                  placeholderTextColor={theme.quiet}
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
                    <Feather name="x" size={15} color={theme.muted} />
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.buttonGroup}>
              <Pressable
                style={({ pressed }) => [
                  styles.primaryButton,
                  isSubmitting && styles.buttonDisabled,
                  pressed && !isSubmitting && styles.pressed,
                ]}
                onPress={() => void confirmPayment(true)}
                disabled={isSubmitting}
                accessibilityRole="button"
              >
                {submittingChoice === 'paid' ? (
                  <ActivityIndicator size="small" color={theme.surface} />
                ) : (
                  <Text style={styles.primaryText}>Yes, mark as paid</Text>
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
                  <ActivityIndicator size="small" color={theme.ink} />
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
      backgroundColor: theme.canvas,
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
      backgroundColor: theme.surface,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 22,
      gap: 20,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
    },
    iconCircle: {
      width: 50,
      height: 50,
      borderRadius: 16,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
    },
    headerBlock: {
      alignItems: 'center',
      gap: 6,
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.ink,
      textAlign: 'center',
      letterSpacing: -0.3,
    },
    subtitle: {
      color: theme.muted,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },
    amount: {
      fontSize: 34,
      fontWeight: '800',
      color: theme.pine,
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.8,
      marginTop: 4,
    },
    itemTitle: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },
    upiPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.surfaceSoft,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 4,
      marginTop: 2,
    },
    upiText: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '600',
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
    inputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.canvas,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 14,
    },
    input: {
      flex: 1,
      paddingVertical: 12,
      fontSize: 15,
      color: theme.ink,
    },
    clearButton: {
      padding: 6,
    },
    buttonGroup: {
      gap: 10,
    },
    primaryButton: {
      minHeight: 50,
      backgroundColor: theme.pine,
      paddingHorizontal: 18,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 15,
    },
    secondaryButton: {
      minHeight: 48,
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 18,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.line,
    },
    secondaryText: {
      color: theme.ink,
      fontWeight: '700',
      fontSize: 14,
    },
    pressed: {
      opacity: 0.84,
      transform: [{ scale: 0.99 }],
    },
    buttonDisabled: {
      opacity: 0.55,
    },
  });
