import { AnimatedModal } from '@/components/animated-modal';
import { getNeonGlow, MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import type { AppUpdateInfo } from '@/lib/app-version';
import Feather from '@expo/vector-icons/Feather';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type UpdateAvailableModalProps = {
  update: AppUpdateInfo | null;
  onDismiss: () => void;
};

export function UpdateAvailableModal({ update, onDismiss }: UpdateAvailableModalProps) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const [openingStore, setOpeningStore] = useState(false);

  const handleOpenUpdate = useCallback(async () => {
    if (!update || openingStore) return;
    setOpeningStore(true);
    try {
      const canOpen = await Linking.canOpenURL(update.storeUrl);
      if (canOpen) {
        await Linking.openURL(update.storeUrl);
      } else {
        await WebBrowser.openBrowserAsync(update.storeUrl);
      }
    } catch {
      try {
        await WebBrowser.openBrowserAsync(update.storeUrl);
      } catch {
        Alert.alert(
          'Unable to open store',
          'Please open Google Play or your app store to install the latest version of Chit Note.',
        );
      }
    } finally {
      setOpeningStore(false);
    }
  }, [openingStore, update]);

  return (
    <AnimatedModal visible={Boolean(update)} onClose={onDismiss} maxHeight="88%">
      {update ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          bounces={false}
          contentContainerStyle={styles.content}
        >
          {/* Neon gradient update hero */}
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              <View style={styles.livePill}>
                <View style={styles.liveDot} />
                <Text style={styles.livePillText}>NEW VERSION AVAILABLE</Text>
              </View>

              <Pressable
                onPress={onDismiss}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Dismiss update notice"
              >
                <Feather name="x" size={16} color={theme.onHero} />
              </Pressable>
            </View>

            <View style={styles.heroHeadlineRow}>
              <View style={styles.rocketBadge}>
                <Ionicons name="sparkles" size={20} color={theme.heroPositive} />
              </View>
              <View style={styles.heroTitleCol}>
                <Text style={styles.heroTitle}>{update.releaseTitle}</Text>
                <Text style={styles.heroSub}>Chit Note is ready to update</Text>
              </View>
            </View>

            {/* Version transition strip */}
            <View style={styles.versionStrip}>
              <View style={styles.currentVersionChip}>
                <Text style={styles.currentVersionLabel}>Current</Text>
                <Text style={styles.currentVersionValue}>v{update.currentVersion}</Text>
              </View>

              <Feather name="arrow-right" size={15} color={theme.heroPositive} />

              <View style={styles.latestVersionChip}>
                <Text style={styles.latestVersionLabel}>Latest</Text>
                <Text style={styles.latestVersionValue}>v{update.latestVersion}</Text>
              </View>
            </View>
          </View>

          {/* Release highlights */}
          <View style={styles.notesCard}>
            <Text style={styles.notesLabel}>WHAT&apos;S NEW</Text>
            <View style={styles.notesList}>
              {update.releaseNotes.map((line, index) => (
                <View key={`${index}-${line}`} style={styles.noteRow}>
                  <Feather name="check-circle" size={15} color={theme.income} />
                  <Text style={styles.noteText}>{line}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Non-blocking reassurance */}
          <View style={styles.reassuranceRow}>
            <Feather name="shield" size={14} color={theme.info} />
            <Text style={styles.reassuranceText}>
              Optional update · Continue using Chit Note anytime
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actionsCol}>
            <Pressable
              onPress={() => void handleOpenUpdate()}
              disabled={openingStore}
              style={({ pressed }) => [
                styles.updateButton,
                openingStore && styles.disabled,
                pressed && !openingStore && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Update Chit Note to version ${update.latestVersion}`}
            >
              <Feather name="download" size={16} color={theme.onPrimary} />
              <Text style={styles.updateButtonText}>
                {openingStore ? 'Opening store…' : `Update to v${update.latestVersion}`}
              </Text>
            </Pressable>

            <Pressable
              onPress={onDismiss}
              style={({ pressed }) => [styles.laterButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Maybe later"
            >
              <Text style={styles.laterButtonText}>Maybe later</Text>
            </Pressable>
          </View>
        </ScrollView>
      ) : null}
    </AnimatedModal>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    content: {
      gap: 14,
    },
    heroCard: {
      borderRadius: Radii.lg,
      padding: 16,
      gap: 14,
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
    },
    heroTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    livePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: theme.incomeSoft,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.heroPositive,
      ...getNeonGlow(theme.heroPositive, 6),
    },
    livePillText: {
      color: theme.heroPositive,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.7,
    },
    closeButton: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    heroHeadlineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    rocketBadge: {
      width: 44,
      height: 44,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.incomeSoft,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
      ...getNeonGlow(theme.heroPositive, 10),
    },
    heroTitleCol: {
      flex: 1,
      gap: 2,
    },
    heroTitle: {
      color: theme.onHero,
      fontSize: 19,
      fontWeight: '800',
      letterSpacing: -0.4,
      lineHeight: 24,
    },
    heroSub: {
      color: theme.onHeroMuted,
      fontSize: 12.5,
      fontWeight: '500',
    },
    versionStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    currentVersionChip: {
      flex: 1,
      borderRadius: Radii.sm,
      paddingHorizontal: 11,
      paddingVertical: 8,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.divider,
      gap: 1,
    },
    currentVersionLabel: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    currentVersionValue: {
      color: theme.textPrimary,
      fontSize: 14,
      fontWeight: '800',
    },
    latestVersionChip: {
      flex: 1,
      borderRadius: Radii.sm,
      paddingHorizontal: 11,
      paddingVertical: 8,
      backgroundColor: theme.incomeSoft,
      borderWidth: 1,
      borderColor: theme.incomeBorder,
      gap: 1,
    },
    latestVersionLabel: {
      color: theme.income,
      fontSize: 10.5,
      fontWeight: '800',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    latestVersionValue: {
      color: theme.income,
      fontSize: 14,
      fontWeight: '800',
    },
    notesCard: {
      borderRadius: Radii.md,
      padding: 14,
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.divider,
      gap: 10,
    },
    notesLabel: {
      color: theme.primaryText,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    notesList: {
      gap: 8,
    },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 9,
    },
    noteText: {
      flex: 1,
      color: theme.textPrimary,
      fontSize: 13.5,
      lineHeight: 19,
      fontWeight: '500',
    },
    reassuranceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 4,
    },
    reassuranceText: {
      flex: 1,
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '500',
    },
    actionsCol: {
      gap: 8,
      marginTop: 2,
    },
    updateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 48,
      borderRadius: Radii.md,
      backgroundColor: theme.primary,
      experimental_backgroundImage: theme.gradients.progressPrimary,
      ...getNeonGlow(theme.primaryBright, 12),
    },
    updateButtonText: {
      color: theme.onPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    laterButton: {
      minHeight: 44,
      borderRadius: Radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    laterButtonText: {
      color: theme.textSecondary,
      fontSize: 14,
      fontWeight: '700',
    },
    pressed: {
      opacity: 0.84,
    },
    disabled: {
      opacity: 0.65,
    },
  });
