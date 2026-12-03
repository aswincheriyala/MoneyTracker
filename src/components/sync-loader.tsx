import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export function SyncLoader({
  message = 'Fetching your notes…',
  subtitle = 'Syncing safely from your cloud backup',
}: {
  message?: string;
  subtitle?: string;
}) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const shimmer = useSharedValue(0.45);
  const pulseDot = useSharedValue(0.4);
  const cardLift = useSharedValue(0);

  useEffect(() => {
    shimmer.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.42, { duration: 750, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );

    pulseDot.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) }),
        withTiming(0.35, { duration: 500, easing: Easing.in(Easing.ease) }),
      ),
      -1,
      false,
    );

    cardLift.value = withDelay(
      120,
      withRepeat(
        withSequence(
          withTiming(-2, { duration: 900, easing: Easing.inOut(Easing.ease) }),
          withTiming(0, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        ),
        -1,
        false,
      ),
    );
  }, [cardLift, pulseDot, shimmer]);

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
      {/* Branded Status Card */}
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

      {/* Skeleton Note Previews matching NoteCard proportions */}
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

          <View style={styles.skeletonDivider} />

          <View style={styles.skeletonMetrics}>
            <Animated.View style={[styles.bar, styles.barMetric, shimmerStyle]} />
            <Animated.View style={[styles.bar, styles.barMetric, shimmerStyle]} />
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
      gap: 12,
    },
    statusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.line,
      paddingHorizontal: 16,
      paddingVertical: 15,
    },
    brandBadge: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingHorizontal: 10,
      gap: 4,
    },
    badgeBar: {
      height: 2.5,
      borderRadius: 2,
      backgroundColor: theme.sand,
    },
    badgeBarLong: {
      width: 21,
    },
    badgeBarShort: {
      width: 14,
    },
    statusCopy: {
      flex: 1,
      gap: 3,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.clay,
    },
    message: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
    subtitle: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
    },
    skeletonCard: {
      backgroundColor: theme.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: theme.line,
      padding: 18,
      gap: 14,
    },
    skeletonHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    skeletonIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.surfaceSoft,
    },
    skeletonTitleCol: {
      flex: 1,
      gap: 7,
    },
    bar: {
      borderRadius: 6,
      backgroundColor: theme.surfaceSoft,
    },
    barTitle: {
      height: 14,
      width: '58%',
    },
    barMeta: {
      height: 10,
      width: '28%',
    },
    barAmount: {
      height: 26,
      width: '44%',
      borderRadius: 8,
    },
    skeletonDivider: {
      height: 1,
      backgroundColor: theme.line,
    },
    skeletonMetrics: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: 16,
    },
    barMetric: {
      height: 12,
      flex: 1,
    },
    barProgress: {
      height: 6,
      width: '100%',
      borderRadius: 3,
    },
  });
