import { getCardElevation, MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export function SyncLoader({
  message = 'Fetching your data…',
  subtitle = 'Syncing safely from cloud backup',
}: {
  message?: string;
  subtitle?: string;
}) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();

  const shimmer = useSharedValue(0.45);
  const pulseDot = useSharedValue(0.5);
  const cardLift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    shimmer.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 760, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.45, { duration: 760, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    pulseDot.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 520, easing: Easing.out(Easing.ease) }),
        withTiming(0.4, { duration: 520, easing: Easing.in(Easing.ease) }),
      ),
      -1,
      false,
    );

    cardLift.value = withDelay(
      120,
      withRepeat(
        withSequence(
          withTiming(-2, { duration: 920, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 920, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [cardLift, pulseDot, reduceMotion, shimmer]);

  const shimmerStyle = useAnimatedStyle(() => ({
    opacity: shimmer.value,
  }));

  const dotStyle = useAnimatedStyle(() => ({
    opacity: pulseDot.value,
    transform: [{ scale: 0.85 + pulseDot.value * 0.25 }],
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: cardLift.value }],
  }));

  return (
    <View style={styles.wrapper} accessibilityRole="progressbar" accessibilityLabel={message}>
      <View style={styles.statusBanner}>
        <Animated.View style={[styles.brandBadge, badgeStyle]}>
          <View style={[styles.badgeBar, styles.badgeBarLong]} />
          <View style={[styles.badgeBar, styles.badgeBarShort]} />
          <View style={[styles.badgeBar, styles.badgeBarLong]} />
        </Animated.View>

        <View style={styles.statusCopy}>
          <View style={styles.titleRow}>
            <Animated.View style={[styles.liveDot, dotStyle]} />
            <Text style={styles.message}>{message}</Text>
          </View>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>

      {[1, 0.72].map((cardOpacity, index) => (
        <View key={index} style={[styles.skeletonCard, { opacity: cardOpacity }]}>
          <View style={styles.skeletonHeader}>
            <Animated.View style={[styles.skeletonIcon, shimmerStyle]} />
            <View style={styles.skeletonTitleCol}>
              <Animated.View style={[styles.bar, styles.barTitle, shimmerStyle]} />
              <Animated.View style={[styles.bar, styles.barMeta, shimmerStyle]} />
            </View>
          </View>

          <Animated.View style={[styles.bar, styles.barAmount, shimmerStyle]} />

          <View style={styles.skeletonMetrics}>
            <Animated.View style={[styles.metricBox, styles.metricBoxIncome, shimmerStyle]} />
            <Animated.View style={[styles.metricBox, styles.metricBoxPending, shimmerStyle]} />
          </View>

          <Animated.View style={[styles.bar, styles.barProgress, shimmerStyle]} />
        </View>
      ))}
    </View>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    wrapper: {
      gap: 14,
    },
    statusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: theme.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 16,
      paddingVertical: 15,
      ...getCardElevation(theme, 'card'),
    },
    brandBadge: {
      width: 44,
      height: 44,
      borderRadius: Radii.md,
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingHorizontal: 10,
      gap: 4.5,
    },
    badgeBar: {
      height: 2.5,
      borderRadius: 2,
      backgroundColor: theme.onPrimary,
    },
    badgeBarLong: {
      width: 22,
    },
    badgeBarShort: {
      width: 14,
      backgroundColor: theme.savings,
    },
    statusCopy: {
      flex: 1,
      gap: 3,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    liveDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.incomeBright,
    },
    message: {
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: -0.2,
    },
    subtitle: {
      color: theme.textSecondary,
      fontSize: 12.5,
    },
    skeletonCard: {
      backgroundColor: theme.surface,
      borderRadius: Radii.xl,
      borderWidth: 1,
      borderColor: theme.divider,
      padding: 16,
      gap: 14,
    },
    skeletonHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    skeletonIcon: {
      width: 42,
      height: 42,
      borderRadius: Radii.md,
      backgroundColor: theme.primarySoft,
    },
    skeletonTitleCol: {
      flex: 1,
      gap: 6,
    },
    bar: {
      borderRadius: 8,
      backgroundColor: theme.surfaceSoft,
    },
    barTitle: {
      width: '56%',
      height: 15,
    },
    barMeta: {
      width: '32%',
      height: 11,
    },
    barAmount: {
      width: '44%',
      height: 26,
      borderRadius: 10,
    },
    skeletonMetrics: {
      flexDirection: 'row',
      gap: 10,
    },
    metricBox: {
      flex: 1,
      height: 52,
      borderRadius: Radii.md,
    },
    metricBoxIncome: {
      backgroundColor: theme.incomeSoft,
    },
    metricBoxPending: {
      backgroundColor: theme.warningSoft,
    },
    barProgress: {
      width: '100%',
      height: 7,
      borderRadius: 4,
    },
  });
