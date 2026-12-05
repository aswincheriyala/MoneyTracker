import { getCardElevation, getNeonGlow, useMoneyTheme } from '@/constants/money-theme';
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
        tabBarActiveTintColor: theme.mode === 'dark' ? theme.primaryText : theme.primary,
        tabBarInactiveTintColor: theme.textTertiary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: theme.elevatedSurface,
          borderTopColor: theme.divider,
          borderTopWidth: 1,
          height: 62 + bottomInset,
          paddingTop: 8,
          paddingBottom: bottomInset,
          ...getCardElevation(theme, 'card'),
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          letterSpacing: 0.3,
          marginTop: 3,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Money',
          tabBarActiveTintColor: theme.mode === 'dark' ? theme.primaryText : theme.primary,
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: theme.primarySoft,
                  borderColor: theme.primaryBorder,
                  borderWidth: 1,
                  ...(theme.mode === 'dark' ? getNeonGlow('rgba(139, 92, 246, 0.34)', 10) : {}),
                },
              ]}
            >
              <Feather
                name="pie-chart"
                size={18}
                color={focused ? (theme.mode === 'dark' ? theme.primaryBright : theme.primary) : color}
              />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="text-notes"
        options={{
          title: 'Notes',
          tabBarActiveTintColor: theme.mode === 'dark' ? theme.secondary : theme.notes,
          tabBarIcon: ({ color, focused }) => (
            <View
              style={[
                styles.iconPill,
                focused && {
                  backgroundColor: theme.mode === 'dark' ? theme.infoSoft : theme.notesSoft,
                  borderColor: theme.mode === 'dark' ? theme.infoBorder : theme.notesBorder,
                  borderWidth: 1,
                  ...(theme.mode === 'dark' ? getNeonGlow('rgba(34, 211, 238, 0.3)', 10) : {}),
                },
              ]}
            >
              <Feather
                name="file-text"
                size={18}
                color={focused ? (theme.mode === 'dark' ? theme.secondary : theme.notes) : color}
              />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    width: 48,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
