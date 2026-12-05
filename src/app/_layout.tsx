import { UpdateAvailableModal } from '@/components/update-available-modal';
import { getMoneyTheme, useMoneyTheme } from '@/constants/money-theme';
import { AppProvider, useAppData } from '@/context/app-context';
import type { AppUpdateInfo } from '@/lib/app-version';
import { loadCurrencyPreference } from '@/lib/currency-preference';
import { loadThemePreference, useThemePreference } from '@/lib/theme-preference';
import { checkForAppUpdate } from '@/lib/update-check';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

export default function RootLayout() {
  const systemScheme = useColorScheme();
  const [preference] = useThemePreference();
  const colorScheme = preference === 'system' ? systemScheme : preference;
  const isLight = colorScheme === 'light';
  const theme = useMoneyTheme();

  useEffect(() => {
    void loadThemePreference();
    void loadCurrencyPreference();
  }, []);

  const navigationTheme = useMemo(() => {
    const base = isLight ? DefaultTheme : DarkTheme;
    const resolvedTheme = getMoneyTheme(colorScheme);
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: resolvedTheme.primary,
        background: resolvedTheme.background,
        card: resolvedTheme.surface,
        text: resolvedTheme.textPrimary,
        border: resolvedTheme.divider,
        notification: resolvedTheme.expenseBright,
      },
    };
  }, [colorScheme, isLight]);

  return (
    <SafeAreaProvider style={{ backgroundColor: theme.background }}>
      <AppProvider>
        <ThemeProvider value={navigationTheme}>
          <StatusBar style={isLight ? 'dark' : 'light'} />
          <RootStack />
        </ThemeProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { user, loading } = useAppData();
  const [updateInfo, setUpdateInfo] = useState<AppUpdateInfo | null>(null);
  const dismissedVersionRef = useRef<string | null>(null);
  const checkingRef = useRef(false);

  const runUpdateCheck = useCallback(async () => {
    if (checkingRef.current) return;
    checkingRef.current = true;
    try {
      const info = await checkForAppUpdate();
      if (info && info.latestVersion !== dismissedVersionRef.current) {
        setUpdateInfo(info);
      }
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    void runUpdateCheck();

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void runUpdateCheck();
      }
    });
    return () => subscription.remove();
  }, [loading, runUpdateCheck]);

  const handleDismissUpdate = useCallback(() => {
    if (updateInfo) {
      dismissedVersionRef.current = updateInfo.latestVersion;
    }
    setUpdateInfo(null);
  }, [updateInfo]);

  if (loading) {
    return null;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!user}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={!user || Boolean(user.isGuest)}>
          <Stack.Screen name="auth/callback" />
        </Stack.Protected>
        <Stack.Protected guard={Boolean(user)}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>

      <UpdateAvailableModal update={updateInfo} onDismiss={handleDismissUpdate} />
    </>
  );
}
