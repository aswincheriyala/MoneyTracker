import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { signIn, continueAsGuest, loading } = useAppData();
  const [busyAction, setBusyAction] = useState<'guest' | 'google' | null>(null);

  const handleContinueAsGuest = async () => {
    if (loading || busyAction) return;
    setBusyAction('guest');
    try {
      await continueAsGuest();
      router.replace('/(app)');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to start local mode.';
      Alert.alert('Unable to continue', message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || busyAction) return;
    setBusyAction('google');
    try {
      await signIn();
      router.replace('/(app)');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to start Google sign-in.';
      Alert.alert('Google sign-in unavailable', message);
    } finally {
      setBusyAction(null);
    }
  };

  const isDisabled = loading || busyAction !== null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Minimal Brand */}
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <View style={styles.markLineLong} />
            <View style={styles.markLineShort} />
            <View style={styles.markLineLong} />
          </View>
          <Text style={styles.brandName}>MONEY TRACKER</Text>
        </View>

        {/* Focused Hero + Single Visual Preview */}
        <View style={styles.centerBlock}>
          <View style={styles.hero}>
            <Text style={styles.title}>Know where{'\n'}every rupee goes.</Text>
            <Text style={styles.subtitle}>
              Break any budget into clear items and pay directly via UPI.
            </Text>
          </View>

          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.previewEyebrow}>MONTHLY BILLS</Text>
                <Text style={styles.previewTotal}>₹24,000</Text>
              </View>
              <Text style={styles.previewProgressText}>75% paid</Text>
            </View>

            <View style={styles.previewProgressTrack}>
              <View style={styles.previewProgressFill} />
            </View>

            <View style={styles.previewRows}>
              <View style={styles.previewItem}>
                <View style={styles.previewItemLeft}>
                  <View style={[styles.previewStatusDot, styles.previewDotPaid]} />
                  <Text style={[styles.previewItemTitle, styles.previewItemDone]}>House Rent</Text>
                </View>
                <View style={styles.previewItemRight}>
                  <Text style={styles.previewItemAmount}>₹18,000</Text>
                  <View style={styles.paidChip}>
                    <Text style={styles.paidChipText}>PAID</Text>
                  </View>
                </View>
              </View>

              <View style={styles.previewDivider} />

              <View style={styles.previewItem}>
                <View style={styles.previewItemLeft}>
                  <View style={[styles.previewStatusDot, styles.previewDotPending]} />
                  <Text style={styles.previewItemTitle}>Electricity</Text>
                </View>
                <View style={styles.previewItemRight}>
                  <Text style={styles.previewItemAmount}>₹6,000</Text>
                  <View style={styles.upiChip}>
                    <Text style={styles.upiChipText}>Pay UPI</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Clean Action Dock */}
        <View style={styles.actionSection}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              pressed && !isDisabled && styles.primaryButtonPressed,
              isDisabled && styles.buttonDisabled,
            ]}
            onPress={() => void handleContinueAsGuest()}
            disabled={isDisabled}
            accessibilityRole="button"
          >
            {busyAction === 'guest' ? (
              <ActivityIndicator size="small" color={theme.surface} />
            ) : (
              <View style={styles.buttonInner}>
                <Text style={styles.primaryButtonText}>Continue as guest</Text>
                <Feather name="arrow-right" size={18} color={theme.sand} />
              </View>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && !isDisabled && styles.secondaryButtonPressed,
              isDisabled && styles.buttonDisabled,
            ]}
            onPress={() => void handleGoogleSignIn()}
            disabled={isDisabled}
            accessibilityRole="button"
          >
            {busyAction === 'google' ? (
              <ActivityIndicator size="small" color={theme.pine} />
            ) : (
              <View style={styles.buttonInner}>
                <Text style={styles.googleMark}>G</Text>
                <Text style={styles.secondaryButtonText}>Continue with Google</Text>
                <Feather name="chevron-right" size={18} color={theme.muted} />
              </View>
            )}
          </Pressable>

          <Text style={styles.footerNote}>Saved on this device · Sync anytime</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.canvas,
    },
    page: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 24,
      paddingTop: 22,
      paddingBottom: 28,
      gap: 28,
    },

    /* Brand */
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    brandMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingHorizontal: 8,
      gap: 3,
    },
    markLineLong: {
      width: 17,
      height: 2,
      borderRadius: 1,
      backgroundColor: theme.sand,
    },
    markLineShort: {
      width: 11,
      height: 2,
      borderRadius: 1,
      backgroundColor: theme.sand,
    },
    brandName: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1,
    },

    /* Center Hero + Preview */
    centerBlock: {
      gap: 26,
    },
    hero: {
      gap: 12,
    },
    title: {
      color: theme.ink,
      fontFamily: 'serif',
      fontSize: 38,
      fontWeight: '600',
      lineHeight: 44,
      letterSpacing: -0.5,
    },
    subtitle: {
      color: theme.muted,
      fontSize: 15,
      lineHeight: 22,
      maxWidth: 320,
    },

    /* Visual Preview Card */
    previewCard: {
      backgroundColor: theme.pine,
      borderRadius: 20,
      padding: 18,
      gap: 12,
      ...Platform.select({
        ios: {
          shadowColor: theme.pine,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.22,
          shadowRadius: 16,
        },
        android: {
          elevation: 5,
        },
      }),
    },
    previewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: 12,
    },
    previewEyebrow: {
      color: theme.surface,
      opacity: 0.72,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.9,
    },
    previewTotal: {
      color: theme.surface,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.6,
      marginTop: 2,
    },
    previewProgressText: {
      color: theme.sand,
      fontSize: 12,
      fontWeight: '700',
    },
    previewProgressTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    previewProgressFill: {
      width: '75%',
      height: '100%',
      borderRadius: 3,
      backgroundColor: theme.sand,
    },
    previewRows: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 4,
    },
    previewItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
      gap: 8,
    },
    previewItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flex: 1,
    },
    previewStatusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    previewDotPaid: {
      backgroundColor: theme.paid,
    },
    previewDotPending: {
      backgroundColor: theme.pending,
    },
    previewItemTitle: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '700',
    },
    previewItemDone: {
      color: theme.muted,
      textDecorationLine: 'line-through',
    },
    previewItemRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    previewItemAmount: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '800',
    },
    paidChip: {
      backgroundColor: theme.paidSoft,
      borderRadius: 8,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    paidChipText: {
      color: theme.paid,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    upiChip: {
      backgroundColor: theme.pendingSoft,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    upiChipText: {
      color: theme.pending,
      fontSize: 10,
      fontWeight: '800',
    },
    previewDivider: {
      height: 1,
      backgroundColor: theme.line,
    },

    /* Actions */
    actionSection: {
      gap: 10,
    },
    primaryButton: {
      minHeight: 54,
      borderRadius: 14,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    primaryButtonPressed: {
      backgroundColor: theme.pinePressed,
      transform: [{ scale: 0.99 }],
    },
    secondaryButton: {
      minHeight: 50,
      borderRadius: 14,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    secondaryButtonPressed: {
      backgroundColor: theme.surfaceSoft,
      transform: [{ scale: 0.99 }],
    },
    buttonInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    primaryButtonText: {
      color: theme.surface,
      fontSize: 15,
      fontWeight: '700',
    },
    googleMark: {
      color: theme.pine,
      fontSize: 17,
      fontWeight: '800',
      width: 18,
      textAlign: 'center',
    },
    secondaryButtonText: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    footerNote: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
      textAlign: 'center',
      marginTop: 4,
    },
  });
