import { getCardElevation, useMoneyTheme } from '@/constants/money-theme';
import Feather from '@expo/vector-icons/Feather';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function AppTabsLayout() {
  const theme = useMoneyTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 18 : 12);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textTertiary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.divider,
          borderTopWidth: StyleSheet.hairlineWidth,
          height: 60 + bottomInset,
          paddingTop: 8,
          paddingBottom: bottomInset,
          ...getCardElevation(theme, 'card'),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.25,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Money',
          tabBarActiveTintColor: theme.primary,
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && { backgroundColor: theme.primarySoft },
              ]}
            >
              <Feather name="pie-chart" size={18} color={focused ? theme.primary : color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="text-notes"
        options={{
          title: 'Notes',
          tabBarActiveTintColor: theme.notes,
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && { backgroundColor: theme.notesSoft },
              ]}
            >
              <Feather name="file-text" size={18} color={focused ? theme.notes : color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 46,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
