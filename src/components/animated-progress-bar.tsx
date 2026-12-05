import { getNeonGlow, useMoneyTheme } from '@/constants/money-theme';
import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

type AnimatedProgressBarProps = {
  percent: number;
  fillColor?: string;
  fillGradient?: string;
  trackColor?: string;
  height?: number;
  glow?: boolean;
  style?: ViewStyle;
};

const CALM_EASING = Easing.bezier(0.22, 1, 0.36, 1);

/** Smooth non-bouncing animated horizontal progress bar with optional gradient & neon glow. */
export function AnimatedProgressBar({
  percent,
  fillColor,
  fillGradient,
  trackColor,
  height = 7,
  glow = false,
  style,
}: AnimatedProgressBarProps) {
  const theme = useMoneyTheme();
  const reduceMotion = useReducedMotion();
  const clamped = Math.min(Math.max(Number(percent) || 0, 0), 100);
  const widthProgress = useSharedValue(reduceMotion ? clamped : 0);

  useEffect(() => {
    if (reduceMotion) {
      widthProgress.set(clamped);
      return;
    }
    widthProgress.set(withTiming(clamped, { duration: 480, easing: CALM_EASING }));
  }, [clamped, reduceMotion, widthProgress]);

  const resolvedFill = fillColor ?? theme.primary;
  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(widthProgress.value * 10) / 10}%`,
  }));

  return (
    <View
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor ?? theme.surfaceSoft,
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          styles.fill,
          {
            borderRadius: height / 2,
            backgroundColor: resolvedFill,
            ...(fillGradient ? { experimental_backgroundImage: fillGradient } : {}),
            ...(glow && clamped > 0 ? getNeonGlow(resolvedFill, 8) : {}),
          },
          fillStyle,
        ]}
      />
    </View>
  );
}

export type SegmentSlice = {
  key: string;
  value: number;
  color: string;
};

/** Multi-segment proportional distribution bar for ledgers & status splits. */
export function MultiSegmentBar({
  segments,
  height = 10,
  trackColor,
}: {
  segments: SegmentSlice[];
  height?: number;
  trackColor?: string;
}) {
  const theme = useMoneyTheme();
  const visibleSegments = segments.filter((segment) => segment.value > 0);
  const total = visibleSegments.reduce((sum, segment) => sum + segment.value, 0);

  if (total <= 0) {
    return (
      <View
        style={[
          styles.track,
          {
            height,
            borderRadius: height / 2,
            backgroundColor: trackColor ?? theme.surfaceSoft,
          },
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.segmentTrack,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: trackColor ?? theme.surfaceSoft,
        },
      ]}
    >
      {visibleSegments.map((segment, index) => (
        <View
          key={segment.key}
          style={[
            styles.segmentPiece,
            {
              flex: segment.value,
              backgroundColor: segment.color,
              marginLeft: index > 0 ? 2.5 : 0,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
  segmentTrack: {
    width: '100%',
    flexDirection: 'row',
    overflow: 'hidden',
    padding: 1.5,
  },
  segmentPiece: {
    height: '100%',
    borderRadius: 99,
  },
});
