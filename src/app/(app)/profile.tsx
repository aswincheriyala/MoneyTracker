import { CurrencyPickerModal } from '@/components/currency-picker-modal';
import { UpdateAvailableModal } from '@/components/update-available-modal';
import { UserAvatar } from '@/components/user-avatar';
import {
  getCardElevation,
  getNeonGlow,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import type { AppUpdateInfo } from '@/lib/app-version';
import { useCurrencyPreference } from '@/lib/currency-preference';
import { formatCurrency, getNoteSummary } from '@/lib/finance';
import { ThemePreference, useThemePreference } from '@/lib/theme-preference';
import { checkForAppUpdate, getInstalledAppVersion } from '@/lib/update-check';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  icon: 'smartphone' | 'sun' | 'moon';
}[] = [
  { value: 'system', label: 'Auto', icon: 'smartphone' },
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
];

export default function ProfileScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [themePreference, setThemePreference] = useThemePreference();
  const [currency, setCurrency] = useCurrencyPreference();
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const {
    user,
    notes,
    textNotes,
    entries,
    signIn,
    signOut,
    syncData,
    syncing,
    lastSyncedAt,
    pendingChangeCount,
  } = useAppData();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isLinking, setIsLinking] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [manualUpdateInfo, setManualUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const installedVersion = useMemo(() => getInstalledAppVersion(), []);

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
        'Your Google account is linked and your data is backed up.',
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

  const handleCheckForUpdates = useCallback(async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const info = await checkForAppUpdate();
      if (info) {
        setManualUpdateInfo(info);
      } else {
        Alert.alert('Up to date', `Chit Note v${installedVersion} is up to date.`);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }, [checkingUpdate, installedVersion]);

  const handleSignOut = useCallback(() => {
    if (isBusy) return;

    if (isGuest) {
      if (notes.length > 0 || textNotes.length > 0) {
        Alert.alert(
          'Exit guest mode?',
          'Exiting guest mode will remove local data stored on this device unless you link a Google account first.',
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
    textNotes.length,
    pendingChangeCount,
    handleLinkGoogle,
    handleSyncAndSignOut,
    performSignOut,
  ]);

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Identity Hero Card */}
        <View style={styles.profileCard}>
          <UserAvatar
            uri={isGuest ? undefined : user?.avatarUrl}
            fallbackText={avatarInitial}
            size={60}
          />
          <View style={styles.profileMeta}>
            <Text style={styles.name} numberOfLines={1}>
              {isGuest ? 'Local Guest Mode' : user?.displayName?.trim() || 'Chit Note User'}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {isGuest ? 'Stored on this device only' : user?.email || 'Google account'}
            </Text>
            <View
              style={[
                styles.accountBadge,
                { backgroundColor: isGuest ? theme.warningSoft : theme.incomeSoft },
              ]}
            >
              <Feather
                name={isGuest ? 'smartphone' : 'check-circle'}
                size={11}
                color={isGuest ? theme.warning : theme.income}
              />
              <Text
                style={[
                  styles.accountBadgeText,
                  { color: isGuest ? theme.warning : theme.income },
                ]}
              >
                {isGuest ? 'Offline Guest' : 'Google Synced'}
              </Text>
            </View>
          </View>
        </View>

        {/* Bento Overview Cards */}
        <View style={styles.bentoRow}>
          <View style={styles.heroStatCard}>
            <Text style={styles.heroStatLabel}>TOTAL TRACKED</Text>
            <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatCurrency(sumTracked, currency.code)}
            </Text>
            <Text style={styles.heroStatSub}>Across {notes.length} ledgers</Text>
          </View>

          <View style={styles.sideStatsCol}>
            <View style={[styles.miniStatCard, { backgroundColor: theme.notesSoft }]}>
              <Text style={[styles.miniStatLabel, { color: theme.notes }]}>NOTES</Text>
              <Text style={styles.miniStatValue}>{textNotes.length}</Text>
            </View>

            <View style={[styles.miniStatCard, { backgroundColor: theme.infoSoft }]}>
              <Text style={[styles.miniStatLabel, { color: theme.info }]}>ITEMS</Text>
              <Text style={styles.miniStatValue}>{entries.length}</Text>
            </View>
          </View>
        </View>

        {/* Preferences Section */}
        <View style={styles.sectionBlock}>
          <Text style={styles.groupHeading}>PREFERENCES</Text>
          <View style={styles.surfaceCard}>
            {/* Theme Picker */}
            <View style={styles.settingBlock}>
              <View style={styles.settingHeaderRow}>
                <View style={[styles.settingIconBadge, { backgroundColor: theme.notesSoft }]}>
                  <Feather name="sliders" size={16} color={theme.notes} />
                </View>
                <View style={styles.flexShrink}>
                  <Text style={styles.cardTitle}>Appearance</Text>
                  <Text style={styles.cardSubtitle}>Choose light, dark, or match device</Text>
                </View>
              </View>

              <View style={styles.segmentedTrack} accessibilityRole="radiogroup">
                {THEME_OPTIONS.map(({ value, label, icon }) => {
                  const isActive = themePreference === value;
                  return (
                    <Pressable
                      key={value}
                      style={[styles.segmentPill, isActive && styles.segmentPillActive]}
                      onPress={() => setThemePreference(value)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isActive }}
                    >
                      <Feather
                        name={icon}
                        size={13}
                        color={isActive ? theme.onPrimary : theme.textSecondary}
                      />
                      <Text style={[styles.segmentText, isActive && styles.segmentTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.divider} />

            {/* Currency Picker */}
            <Pressable
              style={({ pressed }) => [styles.rowBetween, pressed && styles.pressed]}
              onPress={() => setCurrencyModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Change currency"
            >
              <View style={[styles.settingIconBadge, { backgroundColor: theme.infoSoft }]}>
                <Feather name="globe" size={16} color={theme.info} />
              </View>

              <View style={styles.flexShrink}>
                <Text style={styles.cardTitle}>Currency</Text>
                <Text style={styles.cardSubtitle}>
                  {currency.name} ({currency.code})
                </Text>
              </View>

              <View style={styles.currencyPillButton}>
                <Text style={styles.currencyPillSymbol}>{currency.symbol}</Text>
                <Text style={styles.currencyPillCode}>{currency.code}</Text>
                <Feather name="chevron-right" size={14} color={theme.primaryText} />
              </View>
            </Pressable>
          </View>
        </View>

        {/* Cloud & Sync Section */}
        <View style={styles.sectionBlock}>
          <Text style={styles.groupHeading}>BACKUP & SYNC</Text>
          {isGuest ? (
            <View style={styles.surfaceCard}>
              <View style={styles.syncHeaderRow}>
                <View style={styles.syncTitleGroup}>
                  <View style={[styles.settingIconBadge, { backgroundColor: theme.warningSoft }]}>
                    <Feather name="cloud-off" size={16} color={theme.warning} />
                  </View>
                  <Text style={styles.cardTitle}>Cloud backup</Text>
                </View>

                <View style={[styles.statusBadge, styles.statusBadgePending]}>
                  <Text style={[styles.statusBadgeText, styles.statusBadgeTextPending]}>
                    Local only
                  </Text>
                </View>
              </View>

              <Text style={styles.guestSyncCopy}>
                Link a Google account anytime to back up your ledgers and notes across devices. All local items are preserved.
              </Text>

              <Pressable
                style={({ pressed }) => [
                  styles.linkGoogleButton,
                  isBusy && styles.buttonDisabled,
                  pressed && !isBusy && styles.pressed,
                ]}
                onPress={() => void handleLinkGoogle()}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityState={{ disabled: isBusy, busy: isLinking }}
              >
                {isLinking ? (
                  <ActivityIndicator size="small" color={theme.onPrimary} />
                ) : (
                  <>
                    <Feather name="upload-cloud" size={16} color={theme.onPrimary} />
                    <Text style={styles.linkGoogleButtonText}>Link Google account</Text>
                  </>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.surfaceCard}>
              <View style={styles.syncHeaderRow}>
                <View style={styles.syncTitleGroup}>
                  <View
                    style={[
                      styles.settingIconBadge,
                      {
                        backgroundColor:
                          pendingChangeCount > 0 ? theme.warningSoft : theme.incomeSoft,
                      },
                    ]}
                  >
                    <Feather
                      name="cloud"
                      size={16}
                      color={pendingChangeCount > 0 ? theme.warning : theme.income}
                    />
                  </View>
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
                  <Text style={styles.metaHint}>Auto-syncs securely in the background</Text>
                </View>

                <Pressable
                  style={({ pressed }) => [
                    styles.syncPillButton,
                    isBusy && styles.buttonDisabled,
                    pressed && !isBusy && styles.pressed,
                  ]}
                  onPress={() => void handleSync()}
                  disabled={isBusy}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isBusy, busy: syncing }}
                >
                  {syncing ? (
                    <ActivityIndicator size="small" color={theme.onPrimary} />
                  ) : (
                    <>
                      <Feather name="refresh-cw" size={13} color={theme.onPrimary} />
                      <Text style={styles.syncPillText}>Sync now</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* App Version */}
        <View style={styles.sectionBlock}>
          <Text style={styles.groupHeading}>ABOUT</Text>
          <View style={styles.surfaceCard}>
            <View style={styles.syncFooterRow}>
              <View style={[styles.syncTitleGroup, styles.flexShrink]}>
                <View style={[styles.settingIconBadge, { backgroundColor: theme.primarySoft }]}>
                  <Feather name="info" size={16} color={theme.primaryBright} />
                </View>
                <View style={styles.flexShrink}>
                  <Text style={styles.cardTitle}>Chit Note v{installedVersion}</Text>
                  <Text style={styles.metaHint}>Auto-checks for new releases on launch</Text>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.versionCheckButton,
                  checkingUpdate && styles.buttonDisabled,
                  pressed && !checkingUpdate && styles.pressed,
                ]}
                onPress={() => void handleCheckForUpdates()}
                disabled={checkingUpdate}
                accessibilityRole="button"
                accessibilityState={{ disabled: checkingUpdate, busy: checkingUpdate }}
              >
                {checkingUpdate ? (
                  <ActivityIndicator size="small" color={theme.primaryText} />
                ) : (
                  <Text style={styles.versionCheckText}>Check updates</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>

        {/* Sign Out */}
        <Pressable
          style={({ pressed }) => [
            styles.signOutButton,
            isBusy && styles.buttonDisabled,
            pressed && !isBusy && styles.pressed,
          ]}
          onPress={handleSignOut}
          disabled={isBusy}
          accessibilityRole="button"
          accessibilityState={{ disabled: isBusy, busy: isSigningOut }}
        >
          {isSigningOut ? (
            <ActivityIndicator size="small" color={theme.error} />
          ) : (
            <>
              <Feather name="log-out" size={16} color={theme.error} />
              <Text style={styles.signOutText}>
                {isGuest ? 'Exit guest mode' : 'Sign out'}
              </Text>
            </>
          )}
        </Pressable>
      </ScrollView>

      <CurrencyPickerModal
        visible={currencyModalOpen}
        selectedCode={currency.code}
        onSelect={setCurrency}
        onClose={() => setCurrencyModalOpen(false)}
      />

      <UpdateAvailableModal
        update={manualUpdateInfo}
        onDismiss={() => setManualUpdateInfo(null)}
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
      flexGrow: 1,
      paddingHorizontal: 18,
      paddingTop: 12,
      paddingBottom: 34,
      gap: 20,
    },
    flexShrink: {
      flex: 1,
      paddingRight: 8,
    },

    /* Profile Card */
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      backgroundColor: theme.surface,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.divider,
      padding: 18,
      ...getCardElevation(theme, 'card'),
    },
    profileMeta: {
      flex: 1,
      gap: 4,
    },
    name: {
      color: theme.textPrimary,
      fontSize: 20,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    email: {
      color: theme.textSecondary,
      fontSize: 13,
      fontWeight: '500',
    },
    accountBadge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
      marginTop: 3,
    },
    accountBadgeText: {
      fontSize: 11,
      fontWeight: '800',
    },

    /* Bento Overview */
    bentoRow: {
      flexDirection: 'row',
      gap: 10,
    },
    heroStatCard: {
      flex: 1.5,
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      padding: 18,
      justifyContent: 'center',
      gap: 4,
      ...getCardElevation(theme, 'hero'),
    },
    heroStatLabel: {
      color: theme.onHeroMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    heroStatValue: {
      color: theme.onHero,
      fontSize: 26,
      fontWeight: '800',
      letterSpacing: -0.7,
      fontVariant: ['tabular-nums'],
    },
    heroStatSub: {
      color: theme.onHeroMuted,
      fontSize: 12,
      fontWeight: '600',
    },
    sideStatsCol: {
      flex: 1,
      gap: 10,
    },
    miniStatCard: {
      flex: 1,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
      paddingVertical: 11,
      justifyContent: 'center',
      gap: 2,
    },
    miniStatLabel: {
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    miniStatValue: {
      color: theme.textPrimary,
      fontSize: 20,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },

    /* Sections */
    sectionBlock: {
      gap: 8,
    },
    groupHeading: {
      color: theme.textSecondary,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.85,
      marginLeft: 4,
    },
    surfaceCard: {
      backgroundColor: theme.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.divider,
      padding: 16,
      gap: 14,
      ...getCardElevation(theme, 'subtle'),
    },
    settingBlock: {
      gap: 12,
    },
    settingHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    settingIconBadge: {
      width: 36,
      height: 36,
      borderRadius: Radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    cardTitle: {
      color: theme.textPrimary,
      fontSize: 15.5,
      fontWeight: '700',
    },
    cardSubtitle: {
      color: theme.textSecondary,
      fontSize: 12.5,
      marginTop: 1,
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.divider,
    },

    /* Segmented Appearance */
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: theme.surfaceSoft,
      borderRadius: Radii.md,
      padding: 4,
      gap: 4,
    },
    segmentPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 9,
      borderRadius: Radii.sm,
    },
    segmentPillActive: {
      backgroundColor: theme.primary,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.35)', 10) : {}),
    },
    segmentText: {
      color: theme.textSecondary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    segmentTextActive: {
      color: theme.onPrimary,
    },

    currencyPillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.primarySoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    currencyPillSymbol: {
      color: theme.primaryText,
      fontSize: 13.5,
      fontWeight: '800',
    },
    currencyPillCode: {
      color: theme.primaryText,
      fontSize: 12.5,
      fontWeight: '800',
    },

    /* Sync */
    syncHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    syncTitleGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    statusBadge: {
      backgroundColor: theme.incomeSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    statusBadgePending: {
      backgroundColor: theme.warningSoft,
    },
    statusBadgeText: {
      color: theme.income,
      fontSize: 11.5,
      fontWeight: '800',
    },
    statusBadgeTextPending: {
      color: theme.warning,
    },
    guestSyncCopy: {
      color: theme.textSecondary,
      fontSize: 13.5,
      lineHeight: 20,
    },
    linkGoogleButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 48,
      backgroundColor: theme.primary,
      borderRadius: Radii.md,
    },
    linkGoogleButtonText: {
      color: theme.onPrimary,
      fontSize: 14.5,
      fontWeight: '800',
    },
    syncFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    metaLabel: {
      color: theme.textPrimary,
      fontSize: 13,
      fontWeight: '600',
    },
    metaHint: {
      color: theme.textSecondary,
      fontSize: 11.5,
      marginTop: 2,
    },
    syncPillButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      paddingHorizontal: 14,
      paddingVertical: 9,
      minWidth: 100,
      justifyContent: 'center',
    },
    syncPillText: {
      color: theme.onPrimary,
      fontSize: 12.5,
      fontWeight: '800',
    },
    versionCheckButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.primarySoft,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      borderRadius: Radii.pill,
      paddingHorizontal: 13,
      paddingVertical: 8,
      minWidth: 112,
    },
    versionCheckText: {
      color: theme.primaryText,
      fontSize: 12.5,
      fontWeight: '700',
    },

    /* Sign out */
    signOutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 50,
      backgroundColor: theme.errorSoft,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: theme.errorBorder,
      marginTop: 2,
    },
    signOutText: {
      color: theme.error,
      fontSize: 15,
      fontWeight: '800',
    },
    pressed: {
      opacity: 0.84,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
  });
