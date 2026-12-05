import { useMoneyTheme } from '@/constants/money-theme';
import { Stack } from 'expo-router';

export default function AuthLayout() {
  const theme = useMoneyTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    />
  );
}
