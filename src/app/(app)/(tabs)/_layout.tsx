import { useMoneyTheme } from '@/constants/money-theme';
import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AppTabsLayout() {
  const theme = useMoneyTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 10);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.pine,
        tabBarInactiveTintColor: theme.muted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.line,
          borderTopWidth: 1,
          height: 54 + bottomInset,
          paddingTop: 6,
          paddingBottom: bottomInset,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.2,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Money',
          tabBarIcon: ({ color, size }) => <Feather name="pie-chart" size={size - 2} color={color} />,
        }}
      />
      <Tabs.Screen
        name="text-notes"
        options={{
          title: 'Notes',
          tabBarIcon: ({ color, size }) => <Feather name="file-text" size={size - 2} color={color} />,
        }}
      />
    </Tabs>
  );
}
