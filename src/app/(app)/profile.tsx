import { CurrencyPickerModal } from '@/components/currency-picker-modal';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getNoteSummary } from '@/lib/finance';
import { ThemePreference, useThemePreference } from '@/lib/theme-preference';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function ProfileScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [themePreference, setThemePreference] = useThemePreference();
  const [currency, setCurrency] = useCurrencyPreference();
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const { user, notes, entries, signIn, signOut, syncData, syncing, lastSyncedAt, pendingChangeCount } =
    useAppData();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isLinking, setIsLinking] = useState(false);

  const isGuest = Boolean(user?.isGuest);
  const isBusy = isSigningOut || isLinking || syncing;

  const sumTracked = useMemo(
    () => notes.reduce((acc, note) => acc + getNoteSummary(note, entries).totalPaise, 0),
    [notes, entries],
  );

  const avatarInitial = useMemo(() => {
    if (isGuest) return 'C';
    const trimmed = user?.displayName?.trim();
    return trimmed ? trimmed[0].toUpperCase() : 'C';
  }, [isGuest, user?.displayName]);

  const formattedLastSync = useMemo(() => {
    if (!lastSyncedAt) return 'Never synced';
    return new Date(lastSyncedAt).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [lastSyncedAt]);

  const handleLinkGoogle = useCallback(async () => {
    if (isBusy) return;
    setIsLinking(true);
    try {
      await signIn();
      Alert.alert(
        'Cloud backup enabled',
        'Your Google account is linked and your notes are backed up.',
      );
    } catch (error) {
      Alert.alert(
        'Unable to link Google',
        error instanceof Error ? error.message : 'Unable to start Google sign-in.',
      );
    } finally {
      setIsLinking(false);
    }
  }, [isBusy, signIn]);

  const performSignOut = useCallback(async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      router.replace('/(auth)');
    } catch (error) {
      Alert.alert('Sign-out failed', error instanceof Error ? error.message : 'Unknown error');
      setIsSigningOut(false);
    }
  }, [signOut]);

  const handleSync = useCallback(async (): Promise<boolean> => {
    try {
      await syncData();
      Alert.alert('Sync complete', 'Your data is up to date.');
      return true;
    } catch (error) {
      Alert.alert(
        'Sync failed',
        error instanceof Error ? error.message : 'Unable to sync right now.',
      );
      return false;
    }
  }, [syncData]);

  const handleSyncAndSignOut = useCallback(async () => {
    const succeeded = await handleSync();
    if (succeeded) {
      await performSignOut();
    }
  }, [handleSync, performSignOut]);

  const handleSignOut = useCallback(() => {
    if (isBusy) return;

    if (isGuest) {
      if (notes.length > 0) {
        const noteLabel = notes.length === 1 ? 'note' : 'notes';
        Alert.alert(
          'Exit guest mode?',
          `You have ${notes.length} local ${noteLabel} on this device. Exiting guest mode will remove them unless you link a Google account first.`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Link Google', onPress: () => void handleLinkGoogle() },
            {
              text: 'Clear & exit',
              style: 'destructive',
              onPress: () => void performSignOut(),
            },
          ],
        );
        return;
      }

      void performSignOut();
      return;
    }

    if (pendingChangeCount > 0) {
      const changeLabel = pendingChangeCount === 1 ? 'change' : 'changes';
      Alert.alert(
        'Unsynced changes',
        `You have ${pendingChangeCount} unsynced ${changeLabel}. Signing out removes this device's data and will permanently discard them.`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sync & sign out', onPress: () => void handleSyncAndSignOut() },
          {
            text: 'Discard & sign out',
            style: 'destructive',
            onPress: () => void performSignOut(),
          },
        ],
      );
      return;
    }

    void performSignOut();
  }, [
    isBusy,
    isGuest,
    notes.length,
    pendingChangeCount,
    handleLinkGoogle,
    handleSyncAndSignOut,
    performSignOut,
  ]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Horizontal Identity Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar} accessibilityElementsHidden>
              <Text style={styles.avatarText}>{avatarInitial}</Text>
            </View>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.name} numberOfLines={1}>
              {isGuest ? 'Local Notebook' : user?.displayName?.trim() || 'Chit Note User'}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {isGuest ? 'Saved on this device only' : user?.email || 'Google account'}
            </Text>
          </View>
        </View>

        {/* Bento Overview Cards */}
        <View style={styles.bentoRow}>
          <View style={styles.heroStatCard}>
            <Text style={styles.heroStatLabel}>TOTAL TRACKED</Text>
            <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(sumTracked, currency.code)}
            </Text>
          </View>

          <View style={styles.countStatCard}>
            <Text style={styles.countStatLabel}>NOTES</Text>
            <Text style={styles.countStatValue}>{notes.length}</Text>
          </View>
        </View>

        {/* Settings Group */}
        <View style={styles.sectionBlock}>
          <Text style={styles.groupHeading}>PREFERENCES</Text>
          <View style={styles.surfaceCard}>
            <View style={styles.rowBetween}>
              <View style={styles.flexShrink}>
                <Text style={styles.cardTitle}>Theme</Text>
                <Text style={styles.cardSubtitle}>App appearance on device</Text>
              </View>

              {/* Compact Segmented Control */}
              <View style={styles.segmentedTrack} accessibilityRole="radiogroup">
                {THEME_OPTIONS.map(({ value, label }) => {
                  const isActive = themePreference === value;
                  return (
                    <Pressable
                      key={value}
                      style={[styles.segmentPill, isActive && styles.segmentPillActive]}
                      onPress={() => setThemePreference(value)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isActive }}
                    >
                      <Text
                        style={[styles.segmentText, isActive && styles.segmentTextActive]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            <View style={styles.rowBetween}>
              <View style={styles.flexShrink}>
                <Text style={styles.cardTitle}>Currency</Text>
                <Text style={styles.cardSubtitle}>
                  {currency.name} ({currency.code})
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [styles.currencyPillButton, pressed && styles.pressedScale]}
                onPress={() => setCurrencyModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Change currency"
              >
                <Text style={styles.currencyPillSymbol}>{currency.symbol}</Text>
                <Text style={styles.currencyPillCode}>{currency.code}</Text>
                <Feather name="chevron-right" size={14} color={theme.muted} />
              </Pressable>
            </View>
          </View>
        </View>

        {/* Cloud & Sync Group */}
        <View style={styles.sectionBlock}>
          <Text style={styles.groupHeading}>BACKUP & SYNC</Text>
          {isGuest ? (
            <View style={styles.surfaceCard}>
              <View style={styles.syncHeaderRow}>
                <View style={styles.statusDotWrapper}>
                  <View style={[styles.statusDot, styles.statusDotPending]} />
                  <Text style={styles.cardTitle}>Cloud backup</Text>
                </View>

                <View style={[styles.statusBadge, styles.statusBadgePending]}>
                  <Text style={[styles.statusBadgeText, styles.statusBadgeTextPending]}>
                    Local only
                  </Text>
                </View>
              </View>

              <Text style={styles.guestSyncCopy}>
                Link a Google account anytime to back up your notes and sync across devices. Your existing local notes will be kept.
              </Text>

              <Pressable
                style={({ pressed }) => [
                  styles.linkGoogleButton,
                  isBusy && styles.buttonDisabled,
                  pressed && !isBusy && styles.pressedScale,
                ]}
                onPress={() => void handleLinkGoogle()}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityState={{ disabled: isBusy, busy: isLinking }}
              >
                {isLinking ? (
                  <ActivityIndicator size="small" color={theme.surface} />
                ) : (
                  <Text style={styles.linkGoogleButtonText}>Link Google account</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.surfaceCard}>
              <View style={styles.syncHeaderRow}>
                <View style={styles.statusDotWrapper}>
                  <View
                    style={[
                      styles.statusDot,
                      pendingChangeCount > 0 ? styles.statusDotPending : styles.statusDotSynced,
                    ]}
                  />
                  <Text style={styles.cardTitle}>Cloud backup</Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    pendingChangeCount > 0 && styles.statusBadgePending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusBadgeText,
                      pendingChangeCount > 0 && styles.statusBadgeTextPending,
                    ]}
                  >
                    {pendingChangeCount > 0 ? `${pendingChangeCount} unsynced` : 'Up to date'}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.syncFooterRow}>
                <View style={styles.flexShrink}>
                  <Text style={styles.metaLabel}>Last synced · {formattedLastSync}</Text>
                  <Text style={styles.metaHint}>Auto-syncs automatically in the background</Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.syncPillButton,
                    isBusy && styles.buttonDisabled,
                    pressed && !isBusy && styles.pressedScale,
                  ]}
                  onPress={() => void handleSync()}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isBusy, busy: syncing }}
                >
                  {syncing ? (
                    <ActivityIndicator size="small" color={theme.surface} />
                  ) : (
                    <Text style={styles.syncPillText}>Sync now</Text>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* Sign Out / Exit Guest Mode */}
        <View style={styles.footerSection}>
          <Pressable
            style={({ pressed }) => [
              styles.signOutButton,
              isBusy && styles.buttonDisabled,
              pressed && !isBusy && styles.pressedScale,
            ]}
            onPress={handleSignOut}
            disabled={isBusy}
            accessibilityRole="button"
            accessibilityState={{ disabled: isBusy, busy: isSigningOut }}
          >
            {isSigningOut ? (
              <ActivityIndicator size="small" color={theme.danger} />
            ) : (
              <Text style={styles.signOutText}>
                {isGuest ? 'Exit guest mode' : 'Sign out'}
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <CurrencyPickerModal
        visible={currencyModalOpen}
        selectedCode={currency.code}
        onSelect={setCurrency}
        onClose={() => setCurrencyModalOpen(false)}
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
      flexGrow: 1,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: 32,
      gap: 24,
    },
    flexShrink: {
      flex: 1,
      paddingRight: 12,
    },

    /* Profile Header */
    profileHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      paddingVertical: 4,
    },
    avatarRing: {
      padding: 3,
      borderRadius: 36,
      borderWidth: 1.5,
      borderColor: theme.pine,
    },
    avatar: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      alignItems: 'center',
    },
    avatarText: {
      color: theme.surface,
      fontWeight: '800',
      fontSize: 24,
    },
    profileMeta: {
      flex: 1,
      gap: 3,
    },
    name: {
      fontSize: 22,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.4,
    },
    email: {
      color: theme.muted,
      fontSize: 14,
      fontWeight: '500',
    },

    /* Bento Stats */
    bentoRow: {
      flexDirection: 'row',
      gap: 12,
    },
    heroStatCard: {
      flex: 2,
      backgroundColor: theme.pine,
      borderRadius: 16,
      padding: 18,
      justifyContent: 'space-between',
      minHeight: 96,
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
    heroStatLabel: {
      color: theme.surface,
      opacity: 0.78,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
    },
    heroStatValue: {
      color: theme.surface,
      fontSize: 24,
      fontWeight: '800',
      letterSpacing: -0.5,
      marginTop: 8,
    },
    countStatCard: {
      flex: 1,
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 18,
      justifyContent: 'space-between',
      minHeight: 96,
    },
    countStatLabel: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.8,
    },
    countStatValue: {
      color: theme.ink,
      fontSize: 24,
      fontWeight: '800',
      marginTop: 8,
    },

    /* Grouped Sections */
    sectionBlock: {
      gap: 8,
    },
    groupHeading: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.9,
      marginLeft: 4,
    },
    surfaceCard: {
      backgroundColor: theme.surface,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 16,
      gap: 14,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: theme.ink,
      fontWeight: '700',
      fontSize: 15,
    },
    cardSubtitle: {
      color: theme.muted,
      fontSize: 12,
      marginTop: 2,
    },

    /* Segmented Control */
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: theme.canvas,
      borderRadius: 10,
      padding: 3,
      borderWidth: 1,
      borderColor: theme.line,
    },
    segmentPill: {
      paddingVertical: 6,
      paddingHorizontal: 11,
      borderRadius: 7,
    },
    segmentPillActive: {
      backgroundColor: theme.pine,
    },
    segmentText: {
      color: theme.muted,
      fontWeight: '700',
      fontSize: 12,
    },
    segmentTextActive: {
      color: theme.surface,
    },
    currencyPillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.canvas,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: theme.line,
      paddingVertical: 7,
      paddingHorizontal: 11,
    },
    currencyPillSymbol: {
      color: theme.ink,
      fontWeight: '800',
      fontSize: 13,
    },
    currencyPillCode: {
      color: theme.muted,
      fontWeight: '700',
      fontSize: 12,
    },

    /* Cloud & Sync */
    syncHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    statusDotWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    statusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusDotSynced: {
      backgroundColor: theme.pine,
    },
    statusDotPending: {
      backgroundColor: theme.danger,
    },
    statusBadge: {
      backgroundColor: theme.surfaceSoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
    },
    statusBadgePending: {
      backgroundColor: theme.dangerSoft,
    },
    statusBadgeText: {
      color: theme.ink,
      fontSize: 11,
      fontWeight: '700',
    },
    statusBadgeTextPending: {
      color: theme.danger,
    },
    divider: {
      height: 1,
      backgroundColor: theme.line,
    },
    syncFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    metaLabel: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '600',
    },
    metaHint: {
      color: theme.muted,
      fontSize: 12,
      marginTop: 2,
    },
    syncPillButton: {
      backgroundColor: theme.pine,
      borderRadius: 10,
      paddingHorizontal: 16,
      minHeight: 38,
      minWidth: 94,
      justifyContent: 'center',
      alignItems: 'center',
    },
    syncPillText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 13,
    },
    guestSyncCopy: {
      color: theme.muted,
      fontSize: 13,
      lineHeight: 19,
    },
    linkGoogleButton: {
      backgroundColor: theme.pine,
      borderRadius: 12,
      minHeight: 46,
      justifyContent: 'center',
      alignItems: 'center',
    },
    linkGoogleButtonText: {
      color: theme.surface,
      fontWeight: '700',
      fontSize: 14,
    },

    /* Sign Out */
    footerSection: {
      marginTop: 4,
    },
    signOutButton: {
      backgroundColor: theme.dangerSoft,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: theme.danger,
      minHeight: 48,
      justifyContent: 'center',
      alignItems: 'center',
    },
    signOutText: {
      color: theme.danger,
      fontWeight: '700',
      fontSize: 15,
    },
    pressedScale: {
      opacity: 0.82,
      transform: [{ scale: 0.985 }],
    },
    buttonDisabled: {
      opacity: 0.5,
    },
  });