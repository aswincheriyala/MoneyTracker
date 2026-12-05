import { Redirect, Stack } from 'expo-router';

import { useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';

export default function AppLayout() {
  const theme = useMoneyTheme();
  const { user, loading } = useAppData();

  if (loading) {
    return null;
  }

  if (!user) {
    return <Redirect href="/(auth)" />;
  }

  const headerOptions = {
    headerBackButtonDisplayMode: 'minimal' as const,
    headerStyle: { backgroundColor: theme.background },
    headerTintColor: theme.textPrimary,
    headerTitleStyle: { fontWeight: '700' as const, fontSize: 18, color: theme.textPrimary },
    headerShadowVisible: false,
  };

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen
        name="notes/[id]"
        options={{
          headerShown: true,
          title: 'Ledger',
          ...headerOptions,
        }}
      />
      <Stack.Screen
        name="write/[id]"
        options={{
          headerShown: false,
        }}
      />
      <Stack.Screen
        name="entry-form"
        options={{
          headerShown: false,
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="profile"
        options={{
          headerShown: true,
          title: 'Profile & Settings',
          ...headerOptions,
        }}
      />
      <Stack.Screen
        name="payment-confirm"
        options={{
          headerShown: true,
          title: 'Confirm Payment',
          ...headerOptions,
        }}
      />
    </Stack>
  );
}
