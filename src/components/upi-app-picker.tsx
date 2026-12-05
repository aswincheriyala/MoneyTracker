import { AnimatedModal } from '@/components/animated-modal';
import { getNeonGlow, MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import { UpiApp } from '@/lib/upi';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

type UpiAppPickerProps = {
  visible: boolean;
  apps: UpiApp[];
  loading: boolean;
  onSelect: (app: UpiApp) => void;
  onSelectGeneric: () => void;
  onClose: () => void;
};

export function UpiAppPicker({
  visible,
  apps,
  loading,
  onSelect,
  onSelectGeneric,
  onClose,
}: UpiAppPickerProps) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <AnimatedModal visible={visible} onClose={onClose} maxHeight="72%">
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.headerBadge}>
            <Feather name="zap" size={16} color={theme.primaryText} />
          </View>
          <View>
            <Text style={styles.title}>Pay with UPI</Text>
            <Text style={styles.subtitle}>Choose a UPI app to complete payment</Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close UPI app picker"
        >
          <Feather name="x" size={16} color={theme.textSecondary} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={theme.primary} />
          <Text style={styles.loadingText}>Finding installed UPI apps…</Text>
        </View>
      ) : (
        <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.list}>
            {apps.map((app) => (
              <Pressable
                key={app.id}
                style={({ pressed }) => [styles.appRow, pressed && styles.appRowPressed]}
                onPress={() => onSelect(app)}
                accessibilityRole="button"
              >
                {app.icon ? (
                  <View style={styles.iconFrame}>
                    <Image source={{ uri: app.icon }} style={styles.appIcon} contentFit="contain" />
                  </View>
                ) : (
                  <View style={styles.appIconFallback}>
                    <Text style={styles.appIconFallbackText}>{app.name.slice(0, 1)}</Text>
                  </View>
                )}
                <View style={styles.appMeta}>
                  <Text style={styles.appName}>{app.name}</Text>
                  <Text style={styles.appHint}>Instant UPI transfer</Text>
                </View>
                <View style={styles.arrowPill}>
                  <Feather name="arrow-up-right" size={15} color={theme.primaryText} />
                </View>
              </Pressable>
            ))}

            <Pressable
              style={({ pressed }) => [styles.appRow, pressed && styles.appRowPressed]}
              onPress={onSelectGeneric}
              accessibilityRole="button"
            >
              <View style={[styles.appIconFallback, styles.genericIconFallback]}>
                <Text style={styles.genericIconText}>₹</Text>
              </View>
              <View style={styles.appMeta}>
                <Text style={styles.appName}>
                  {apps.length > 0 ? 'Other UPI app' : 'Open UPI app chooser'}
                </Text>
                <Text style={styles.appHint}>System UPI chooser</Text>
              </View>
              <View style={styles.arrowPill}>
                <Feather name="chevron-right" size={16} color={theme.textSecondary} />
              </View>
            </Pressable>
          </View>
        </ScrollView>
      )}
    </AnimatedModal>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      marginTop: 4,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      flex: 1,
    },
    headerBadge: {
      width: 38,
      height: 38,
      borderRadius: Radii.sm,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      fontSize: 19,
      fontWeight: '800',
      color: theme.textPrimary,
      letterSpacing: -0.3,
    },
    subtitle: {
      color: theme.textSecondary,
      fontSize: 12.5,
      marginTop: 1,
    },
    closeButton: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.78,
    },
    loadingWrap: {
      paddingVertical: 32,
      alignItems: 'center',
      gap: 10,
    },
    loadingText: {
      color: theme.textSecondary,
      fontSize: 13.5,
      fontWeight: '500',
    },
    listScroll: {
      flexGrow: 0,
    },
    list: {
      gap: 10,
    },
    appRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: theme.surfaceSoft,
      borderRadius: Radii.lg,
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderWidth: 1,
      borderColor: theme.divider,
    },
    appRowPressed: {
      opacity: 0.88,
      backgroundColor: theme.primarySoft,
      borderColor: theme.primaryBorder,
      ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.22)', 10) : {}),
    },
    iconFrame: {
      width: 40,
      height: 40,
      borderRadius: Radii.sm,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 4,
    },
    appIcon: {
      width: 30,
      height: 30,
      borderRadius: 8,
    },
    appIconFallback: {
      width: 40,
      height: 40,
      borderRadius: Radii.sm,
      backgroundColor: theme.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    genericIconFallback: {
      backgroundColor: theme.infoSoft,
    },
    appIconFallbackText: {
      color: theme.onPrimary,
      fontSize: 16,
      fontWeight: '800',
    },
    genericIconText: {
      color: theme.info,
      fontSize: 17,
      fontWeight: '800',
    },
    appMeta: {
      flex: 1,
      gap: 2,
    },
    appName: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    appHint: {
      color: theme.textTertiary,
      fontSize: 11.5,
      fontWeight: '500',
    },
    arrowPill: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
