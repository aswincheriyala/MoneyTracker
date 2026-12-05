import { MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function AuthCallbackScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <ActivityIndicator size="large" color={theme.primary} />
        <Text style={styles.message}>Completing sign-in…</Text>
        <Text style={styles.sub}>Connecting your Google backup</Text>
      </View>
    </View>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      backgroundColor: theme.background,
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 28,
      paddingVertical: 26,
      alignItems: 'center',
      gap: 10,
    },
    message: {
      color: theme.textPrimary,
      fontSize: 17,
      fontWeight: '800',
      marginTop: 4,
    },
    sub: {
      color: theme.textSecondary,
      fontSize: 13,
    },
  });
