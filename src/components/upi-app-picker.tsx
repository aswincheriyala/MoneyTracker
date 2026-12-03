import { AnimatedModal } from '@/components/animated-modal';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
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
        <View>
          <Text style={styles.title}>Pay with UPI</Text>
          <Text style={styles.subtitle}>Choose an app to complete payment</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close UPI app picker"
        >
          <Feather name="x" size={16} color={theme.muted} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={theme.pine} />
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
                  <Image source={{ uri: app.icon }} style={styles.appIcon} contentFit="contain" />
                ) : (
                  <View style={[styles.appIcon, styles.appIconFallback]}>
                    <Text style={styles.appIconFallbackText}>{app.name.slice(0, 1)}</Text>
                  </View>
                )}
                <Text style={styles.appName}>{app.name}</Text>
                <Feather name="chevron-right" size={18} color={theme.muted} />
              </Pressable>
            ))}

            <Pressable
              style={({ pressed }) => [styles.appRow, pressed && styles.appRowPressed]}
              onPress={onSelectGeneric}
              accessibilityRole="button"
            >
              <View style={[styles.appIcon, styles.appIconFallback]}>
                <Text style={styles.appIconFallbackText}>₹</Text>
              </View>
              <Text style={styles.appName}>
                {apps.length > 0 ? 'Other UPI app' : 'Open UPI app chooser'}
              </Text>
              <Feather name="chevron-right" size={18} color={theme.muted} />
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
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 12,
    },
    title: {
      fontSize: 20,
      fontWeight: '800',
      color: theme.ink,
      letterSpacing: -0.4,
    },
    subtitle: {
      color: theme.muted,
      fontSize: 12,
      marginTop: 2,
    },
    closeButton: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.surfaceSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: {
      opacity: 0.78,
    },
    loadingWrap: {
      paddingVertical: 28,
      alignItems: 'center',
      gap: 10,
    },
    loadingText: {
      color: theme.muted,
      fontSize: 13,
      fontWeight: '500',
    },
    listScroll: {
      flexGrow: 0,
    },
    list: {
      gap: 6,
    },
    appRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 14,
      backgroundColor: theme.canvas,
      borderWidth: 1,
      borderColor: theme.line,
    },
    appRowPressed: {
      backgroundColor: theme.surfaceSoft,
    },
    appIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
    },
    appIconFallback: {
      backgroundColor: theme.surfaceSoft,
      borderWidth: 1,
      borderColor: theme.line,
      alignItems: 'center',
      justifyContent: 'center',
    },
    appIconFallbackText: {
      color: theme.pine,
      fontWeight: '800',
      fontSize: 15,
    },
    appName: {
      flex: 1,
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
  });
