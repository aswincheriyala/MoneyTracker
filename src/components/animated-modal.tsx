import { getCardElevation, MoneyThemeColors, Radii, useMoneyTheme } from '@/constants/money-theme';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

type AnimatedModalProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  maxHeight?: number | `${number}%`;
};

const SOFT_OPEN_EASING = Easing.bezier(0.16, 1, 0.3, 1);
const SOFT_CLOSE_EASING = Easing.inOut(Easing.cubic);
const KEYBOARD_EASING = Easing.bezier(0.22, 1, 0.36, 1);

export function AnimatedModal({ visible, onClose, children, maxHeight = '85%' }: AnimatedModalProps) {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const reduceMotion = useReducedMotion();
  const [isRendered, setIsRendered] = useState(visible);
  const progress = useSharedValue(visible ? 1 : 0);
  const keyboardHeight = useSharedValue(0);

  if (visible && !isRendered) {
    setIsRendered(true);
  }

  useEffect(() => {
    if (visible) {
      progress.set(
        withTiming(1, {
          duration: reduceMotion ? 140 : 280,
          easing: SOFT_OPEN_EASING,
        }),
      );
    } else {
      Keyboard.dismiss();
      progress.set(
        withTiming(
          0,
          {
            duration: reduceMotion ? 120 : 210,
            easing: SOFT_CLOSE_EASING,
          },
          (finished) => {
            'worklet';
            if (finished) scheduleOnRN(setIsRendered, false);
          },
        ),
      );
    }
  }, [visible, progress, reduceMotion]);

  useEffect(() => {
    if (!visible) return;
    if (Platform.OS === 'ios') {
      const showSub = Keyboard.addListener('keyboardWillShow', (event) => {
        keyboardHeight.set(
          withTiming(event.endCoordinates.height, {
            duration: event.duration || 260,
            easing: KEYBOARD_EASING,
          }),
        );
      });
      const hideSub = Keyboard.addListener('keyboardWillHide', (event) => {
        keyboardHeight.set(
          withTiming(0, {
            duration: event.duration || 240,
            easing: KEYBOARD_EASING,
          }),
        );
      });
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }
    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      keyboardHeight.set(
        withTiming(event.endCoordinates.height, {
          duration: 240,
          easing: KEYBOARD_EASING,
        }),
      );
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeight.set(
        withTiming(0, {
          duration: 220,
          easing: KEYBOARD_EASING,
        }),
      );
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible, keyboardHeight]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
  }));

  const cardStyle = useAnimatedStyle(() => {
    if (reduceMotion) {
      return { opacity: progress.value };
    }
    return {
      opacity: interpolate(progress.value, [0, 0.35, 1], [0, 0.88, 1]),
      transform: [
        { translateY: interpolate(progress.value, [0, 1], [20, 0]) },
        { scale: interpolate(progress.value, [0, 1], [0.975, 1]) },
      ],
    };
  });

  const keyboardStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeight.value,
  }));

  if (!isRendered) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'box-none' : 'none'}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Dismiss" />
        <Animated.View style={[styles.keyboardContainer, keyboardStyle]} pointerEvents="box-none">
          <Animated.View style={[styles.card, { maxHeight }, cardStyle]}>
            <View style={styles.topAccent} />
            {children}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: theme.overlay,
    },
    keyboardContainer: {
      flex: 1,
      justifyContent: 'center',
      padding: 20,
    },
    card: {
      backgroundColor: theme.elevatedSurface,
      borderRadius: Radii.hero,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      padding: 20,
      gap: 14,
      overflow: 'hidden',
      ...getCardElevation(theme, 'hero'),
    },
    topAccent: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 3.5,
      backgroundColor: theme.primary,
      experimental_backgroundImage: theme.gradients.progressPrimary,
    },
  });
