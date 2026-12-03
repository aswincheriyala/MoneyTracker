import { CurrencyPickerModal } from '@/components/currency-picker-modal';
import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import {
  getCurrencyOption,
  QUICK_CURRENCY_CODES,
  useCurrencyPreference,
} from '@/lib/currency-preference';
import { formatCurrency } from '@/lib/finance';
import Feather from '@expo/vector-icons/Feather';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { signIn, continueAsGuest, loading } = useAppData();
  const [currency, setCurrency] = useCurrencyPreference();
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'guest' | 'google' | null>(null);
  const reduceMotion = useReducedMotion();
  const isFirstRender = useRef(true);

  // Staggered entrance values
  const brandEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const heroEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const cardEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const rowOneEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const rowTwoEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const currencyEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const dockEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const progressFill = useSharedValue(reduceMotion ? 0.75 : 0);

  // Calm continuous ambient motion
  const orbBreath = useSharedValue(0);
  const orbCounter = useSharedValue(0);
  const cardFloat = useSharedValue(0);
  const pendingHalo = useSharedValue(0);
  const cardPulse = useSharedValue(1);
  const guestScale = useSharedValue(1);
  const googleScale = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      brandEntrance.value = 1;
      heroEntrance.value = 1;
      cardEntrance.value = 1;
      rowOneEntrance.value = 1;
      rowTwoEntrance.value = 1;
      currencyEntrance.value = 1;
      dockEntrance.value = 1;
      progressFill.value = 0.75;
      return;
    }

    const calmEase = Easing.bezier(0.22, 1, 0.36, 1);

    brandEntrance.value = withTiming(1, { duration: 520, easing: calmEase });
    heroEntrance.value = withDelay(90, withTiming(1, { duration: 600, easing: calmEase }));
    cardEntrance.value = withDelay(180, withTiming(1, { duration: 680, easing: calmEase }));
    rowOneEntrance.value = withDelay(320, withTiming(1, { duration: 500, easing: calmEase }));
    rowTwoEntrance.value = withDelay(420, withTiming(1, { duration: 500, easing: calmEase }));
    currencyEntrance.value = withDelay(300, withTiming(1, { duration: 560, easing: calmEase }));
    dockEntrance.value = withDelay(400, withTiming(1, { duration: 600, easing: calmEase }));
    progressFill.value = withDelay(360, withTiming(0.75, { duration: 900, easing: calmEase }));

    orbBreath.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );

    orbCounter.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 6200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 6200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );

    cardFloat.value = withDelay(
      700,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
        false,
      ),
    );

    pendingHalo.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.in(Easing.ease) }),
      ),
      -1,
      false,
    );

    return () => {
      cancelAnimation(orbBreath);
      cancelAnimation(orbCounter);
      cancelAnimation(cardFloat);
      cancelAnimation(pendingHalo);
    };
  }, [
    brandEntrance,
    cardEntrance,
    cardFloat,
    currencyEntrance,
    dockEntrance,
    heroEntrance,
    orbBreath,
    orbCounter,
    pendingHalo,
    progressFill,
    reduceMotion,
    rowOneEntrance,
    rowTwoEntrance,
  ]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (reduceMotion) return;
    cardPulse.value = withSequence(
      withTiming(0.988, { duration: 110, easing: Easing.out(Easing.quad) }),
      withTiming(1, { duration: 220, easing: Easing.bezier(0.22, 1, 0.36, 1) }),
    );
  }, [cardPulse, currency.code, reduceMotion]);

  const orbTopStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(orbBreath.value, [0, 1], [-12, 16]) },
      { translateX: interpolate(orbBreath.value, [0, 1], [8, -10]) },
      { scale: interpolate(orbBreath.value, [0, 1], [0.96, 1.06]) },
    ],
  }));

  const orbBottomStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(orbCounter.value, [0, 1], [14, -14]) },
      { translateX: interpolate(orbCounter.value, [0, 1], [-10, 10]) },
      { scale: interpolate(orbCounter.value, [0, 1], [1.04, 0.95]) },
    ],
  }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandEntrance.value,
    transform: [{ translateY: interpolate(brandEntrance.value, [0, 1], [10, 0]) }],
  }));

  const markLineOneStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: interpolate(brandEntrance.value, [0, 1], [0.35, 1]) }],
  }));

  const markLineTwoStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: interpolate(brandEntrance.value, [0, 1], [0.25, 1]) }],
  }));

  const heroStyle = useAnimatedStyle(() => ({
    opacity: heroEntrance.value,
    transform: [{ translateY: interpolate(heroEntrance.value, [0, 1], [18, 0]) }],
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardEntrance.value,
    transform: [
      { translateY: interpolate(cardEntrance.value, [0, 1], [22, 0]) + interpolate(cardFloat.value, [0, 1], [0, -4]) },
      { scale: interpolate(cardEntrance.value, [0, 1], [0.965, 1]) * cardPulse.value },
    ],
  }));

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progressFill.value * 1000) / 10}%`,
  }));

  const rowOneStyle = useAnimatedStyle(() => ({
    opacity: rowOneEntrance.value,
    transform: [{ translateY: interpolate(rowOneEntrance.value, [0, 1], [8, 0]) }],
  }));

  const rowTwoStyle = useAnimatedStyle(() => ({
    opacity: rowTwoEntrance.value,
    transform: [{ translateY: interpolate(rowTwoEntrance.value, [0, 1], [8, 0]) }],
  }));

  const pendingHaloStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pendingHalo.value, [0, 1], [0.55, 0]),
    transform: [{ scale: interpolate(pendingHalo.value, [0, 1], [1, 2.3]) }],
  }));

  const currencyStyle = useAnimatedStyle(() => ({
    opacity: currencyEntrance.value,
    transform: [{ translateY: interpolate(currencyEntrance.value, [0, 1], [14, 0]) }],
  }));

  const dockStyle = useAnimatedStyle(() => ({
    opacity: dockEntrance.value,
    transform: [{ translateY: interpolate(dockEntrance.value, [0, 1], [18, 0]) }],
  }));

  const guestButtonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: guestScale.value }],
  }));

  const googleButtonAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: googleScale.value }],
  }));

  const handleContinueAsGuest = async () => {
    if (loading || busyAction) return;
    setBusyAction('guest');
    try {
      await continueAsGuest();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to start local mode.';
      Alert.alert('Unable to continue', message);
    } finally {
      setBusyAction(null);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || busyAction) return;
    setBusyAction('google');
    try {
      await signIn();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to start Google sign-in.';
      Alert.alert('Google sign-in unavailable', message);
    } finally {
      setBusyAction(null);
    }
  };

  const isDisabled = loading || busyAction !== null;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Ambient Calm Background Auras */}
      <View style={styles.ambientLayer} pointerEvents="none">
        <Animated.View style={[styles.ambientOrbTop, orbTopStyle]} />
        <Animated.View style={[styles.ambientOrbBottom, orbBottomStyle]} />
      </View>

      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Minimal Brand */}
        <Animated.View style={[styles.brandRow, brandStyle]}>
          <View style={styles.brandMark}>
            <Animated.View style={[styles.markLineLong, markLineOneStyle]} />
            <Animated.View style={[styles.markLineShort, markLineTwoStyle]} />
            <Animated.View style={[styles.markLineLong, markLineOneStyle]} />
          </View>
          <Text style={styles.brandName}>CHIT NOTE</Text>
        </Animated.View>

        {/* Focused Hero + Single Visual Preview */}
        <View style={styles.centerBlock}>
          <Animated.View style={[styles.hero, heroStyle]}>
            <Text style={styles.title}>Know where{'\n'}your money goes.</Text>
            <Text style={styles.subtitle}>
              {currency.code === 'INR'
                ? 'Break any budget into clear items and pay directly via UPI.'
                : 'Break any budget into clear items and stay on top of every payment.'}
            </Text>
          </Animated.View>

          <Animated.View style={[styles.previewCard, cardStyle]}>
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.previewEyebrow}>MONTHLY BILLS</Text>
                <Text style={styles.previewTotal}>{formatCurrency(2400000, currency.code)}</Text>
              </View>
              <Text style={styles.previewProgressText}>75% paid</Text>
            </View>

            <View style={styles.previewProgressTrack}>
              <Animated.View style={[styles.previewProgressFill, progressFillStyle]} />
            </View>

            <View style={styles.previewRows}>
              <Animated.View style={[styles.previewItem, rowOneStyle]}>
                <View style={styles.previewItemLeft}>
                  <View style={[styles.previewStatusDot, styles.previewDotPaid]} />
                  <Text style={[styles.previewItemTitle, styles.previewItemDone]}>House Rent</Text>
                </View>
                <View style={styles.previewItemRight}>
                  <Text style={styles.previewItemAmount}>
                    {formatCurrency(1800000, currency.code)}
                  </Text>
                  <View style={styles.paidChip}>
                    <Text style={styles.paidChipText}>PAID</Text>
                  </View>
                </View>
              </Animated.View>

              <View style={styles.previewDivider} />

              <Animated.View style={[styles.previewItem, rowTwoStyle]}>
                <View style={styles.previewItemLeft}>
                  <View style={styles.pendingDotWrap}>
                    <Animated.View style={[styles.pendingHalo, pendingHaloStyle]} />
                    <View style={[styles.previewStatusDot, styles.previewDotPending]} />
                  </View>
                  <Text style={styles.previewItemTitle}>Electricity</Text>
                </View>
                <View style={styles.previewItemRight}>
                  <Text style={styles.previewItemAmount}>
                    {formatCurrency(600000, currency.code)}
                  </Text>
                  <View style={styles.upiChip}>
                    <Text style={styles.upiChipText}>
                      {currency.code === 'INR' ? 'Pay UPI' : 'PENDING'}
                    </Text>
                  </View>
                </View>
              </Animated.View>
            </View>
          </Animated.View>

          {/* Currency Selection */}
          <Animated.View style={[styles.currencySection, currencyStyle]}>
            <View style={styles.currencyHeader}>
              <Text style={styles.currencyLabel}>CURRENCY</Text>
              <Text style={styles.currencySelectedName}>{currency.name}</Text>
            </View>

            <View style={styles.currencyChipsRow}>
              {QUICK_CURRENCY_CODES.map((code) => {
                const option = getCurrencyOption(code);
                const isSelected = currency.code === code;
                return (
                  <Pressable
                    key={code}
                    style={({ pressed }) => [
                      styles.currencyChip,
                      isSelected && styles.currencyChipActive,
                      pressed && styles.currencyChipPressed,
                    ]}
                    onPress={() => setCurrency(code)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={`Select ${option.name}`}
                  >
                    <Text
                      style={[
                        styles.currencyChipSymbol,
                        isSelected && styles.currencyChipTextActive,
                      ]}
                    >
                      {option.symbol}
                    </Text>
                    <Text
                      style={[
                        styles.currencyChipCode,
                        isSelected && styles.currencyChipTextActive,
                      ]}
                    >
                      {option.code}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                style={({ pressed }) => [
                  styles.currencyChip,
                  !QUICK_CURRENCY_CODES.includes(currency.code) && styles.currencyChipActive,
                  pressed && styles.currencyChipPressed,
                ]}
                onPress={() => setCurrencyModalOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Choose another currency"
              >
                <Text
                  style={[
                    styles.currencyChipCode,
                    !QUICK_CURRENCY_CODES.includes(currency.code) && styles.currencyChipTextActive,
                  ]}
                >
                  {QUICK_CURRENCY_CODES.includes(currency.code)
                    ? 'More'
                    : `${currency.symbol} ${currency.code}`}
                </Text>
                <Feather
                  name="chevron-down"
                  size={13}
                  color={
                    !QUICK_CURRENCY_CODES.includes(currency.code) ? theme.surface : theme.muted
                  }
                />
              </Pressable>
            </View>
          </Animated.View>
        </View>

        {/* Clean Action Dock */}
        <Animated.View style={[styles.actionSection, dockStyle]}>
          <Animated.View style={guestButtonAnimStyle}>
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && !isDisabled && styles.primaryButtonPressed,
                isDisabled && styles.buttonDisabled,
              ]}
              onPressIn={() => {
                if (!isDisabled && !reduceMotion) {
                  guestScale.set(
                    withTiming(0.98, { duration: 120, easing: Easing.out(Easing.cubic) }),
                  );
                }
              }}
              onPressOut={() => {
                if (!reduceMotion) {
                  guestScale.set(
                    withTiming(1, { duration: 180, easing: Easing.bezier(0.22, 1, 0.36, 1) }),
                  );
                }
              }}
              onPress={() => void handleContinueAsGuest()}
              disabled={isDisabled}
              accessibilityRole="button"
            >
              {busyAction === 'guest' ? (
                <ActivityIndicator size="small" color={theme.surface} />
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.primaryButtonText}>Continue as guest</Text>
                  <Feather name="arrow-right" size={18} color={theme.sand} />
                </View>
              )}
            </Pressable>
          </Animated.View>

          <Animated.View style={googleButtonAnimStyle}>
            <Pressable
              style={({ pressed }) => [
                styles.secondaryButton,
                pressed && !isDisabled && styles.secondaryButtonPressed,
                isDisabled && styles.buttonDisabled,
              ]}
              onPressIn={() => {
                if (!isDisabled && !reduceMotion) {
                  googleScale.set(
                    withTiming(0.98, { duration: 120, easing: Easing.out(Easing.cubic) }),
                  );
                }
              }}
              onPressOut={() => {
                if (!reduceMotion) {
                  googleScale.set(
                    withTiming(1, { duration: 180, easing: Easing.bezier(0.22, 1, 0.36, 1) }),
                  );
                }
              }}
              onPress={() => void handleGoogleSignIn()}
              disabled={isDisabled}
              accessibilityRole="button"
            >
              {busyAction === 'google' ? (
                <ActivityIndicator size="small" color={theme.pine} />
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.googleMark}>G</Text>
                  <Text style={styles.secondaryButtonText}>Continue with Google</Text>
                  <Feather name="chevron-right" size={18} color={theme.muted} />
                </View>
              )}
            </Pressable>
          </Animated.View>

          <Text style={styles.footerNote}>Saved on this device · Sync anytime</Text>
        </Animated.View>
      </ScrollView>

      <CurrencyPickerModal
        visible={currencyModalOpen}
        selectedCode={currency.code}
        onSelect={setCurrency}
        onClose={() => setCurrencyModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const makeStyles = (theme: MoneyThemeColors) =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.canvas,
    },
    ambientLayer: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      overflow: 'hidden',
    },
    ambientOrbTop: {
      position: 'absolute',
      top: -90,
      right: -70,
      width: 280,
      height: 280,
      borderRadius: 140,
      backgroundColor: theme.sand,
      opacity: 0.14,
    },
    ambientOrbBottom: {
      position: 'absolute',
      bottom: -110,
      left: -80,
      width: 300,
      height: 300,
      borderRadius: 150,
      backgroundColor: theme.pine,
      opacity: 0.08,
    },
    page: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 24,
      paddingTop: 22,
      paddingBottom: 28,
      gap: 28,
    },

    /* Brand */
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    brandMark: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      alignItems: 'flex-start',
      paddingHorizontal: 8,
      gap: 3,
    },
    markLineLong: {
      width: 17,
      height: 2,
      borderRadius: 1,
      backgroundColor: theme.sand,
    },
    markLineShort: {
      width: 11,
      height: 2,
      borderRadius: 1,
      backgroundColor: theme.sand,
    },
    brandName: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1,
    },

    /* Center Hero + Preview */
    centerBlock: {
      gap: 26,
    },
    hero: {
      gap: 12,
    },
    title: {
      color: theme.ink,
      fontFamily: 'serif',
      fontSize: 38,
      fontWeight: '600',
      lineHeight: 44,
      letterSpacing: -0.5,
    },
    subtitle: {
      color: theme.muted,
      fontSize: 15,
      lineHeight: 22,
      maxWidth: 320,
    },

    /* Visual Preview Card */
    previewCard: {
      backgroundColor: theme.pine,
      borderRadius: 20,
      padding: 18,
      gap: 12,
      ...Platform.select({
        ios: {
          shadowColor: theme.pine,
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.22,
          shadowRadius: 16,
        },
        android: {
          elevation: 5,
        },
      }),
    },
    previewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      gap: 12,
    },
    previewEyebrow: {
      color: theme.surface,
      opacity: 0.72,
      fontSize: 10,
      fontWeight: '700',
      letterSpacing: 0.9,
    },
    previewTotal: {
      color: theme.surface,
      fontSize: 28,
      fontWeight: '800',
      letterSpacing: -0.6,
      marginTop: 2,
    },
    previewProgressText: {
      color: theme.sand,
      fontSize: 12,
      fontWeight: '700',
    },
    previewProgressTrack: {
      height: 5,
      borderRadius: 3,
      backgroundColor: 'rgba(255,255,255,0.2)',
      overflow: 'hidden',
    },
    previewProgressFill: {
      height: '100%',
      borderRadius: 3,
      backgroundColor: theme.sand,
    },
    previewRows: {
      backgroundColor: theme.surface,
      borderRadius: 14,
      paddingHorizontal: 14,
      paddingVertical: 4,
    },
    previewItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 11,
      gap: 8,
    },
    previewItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flex: 1,
    },
    previewStatusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    pendingDotWrap: {
      width: 7,
      height: 7,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pendingHalo: {
      position: 'absolute',
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.pending,
    },
    previewDotPaid: {
      backgroundColor: theme.paid,
    },
    previewDotPending: {
      backgroundColor: theme.pending,
    },
    previewItemTitle: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '700',
    },
    previewItemDone: {
      color: theme.muted,
      textDecorationLine: 'line-through',
    },
    previewItemRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    previewItemAmount: {
      color: theme.ink,
      fontSize: 14,
      fontWeight: '800',
    },
    paidChip: {
      backgroundColor: theme.paidSoft,
      borderRadius: 8,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    paidChipText: {
      color: theme.paid,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    upiChip: {
      backgroundColor: theme.pendingSoft,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    upiChipText: {
      color: theme.pending,
      fontSize: 10,
      fontWeight: '800',
    },
    previewDivider: {
      height: 1,
      backgroundColor: theme.line,
    },

    /* Actions */
    actionSection: {
      gap: 10,
    },
    primaryButton: {
      minHeight: 54,
      borderRadius: 14,
      backgroundColor: theme.pine,
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    primaryButtonPressed: {
      backgroundColor: theme.pinePressed,
      transform: [{ scale: 0.99 }],
    },
    secondaryButton: {
      minHeight: 50,
      borderRadius: 14,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    secondaryButtonPressed: {
      backgroundColor: theme.surfaceSoft,
      transform: [{ scale: 0.99 }],
    },
    buttonInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    primaryButtonText: {
      color: theme.surface,
      fontSize: 15,
      fontWeight: '700',
    },
    googleMark: {
      color: theme.pine,
      fontSize: 17,
      fontWeight: '800',
      width: 18,
      textAlign: 'center',
    },
    secondaryButtonText: {
      color: theme.ink,
      fontSize: 15,
      fontWeight: '700',
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    footerNote: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '500',
      textAlign: 'center',
      marginTop: 4,
    },

    /* Currency Selector */
    currencySection: {
      gap: 10,
    },
    currencyHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    currencyLabel: {
      color: theme.muted,
      fontSize: 11,
      fontWeight: '700',
      letterSpacing: 0.9,
    },
    currencySelectedName: {
      color: theme.ink,
      fontSize: 12,
      fontWeight: '700',
    },
    currencyChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    currencyChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.line,
    },
    currencyChipActive: {
      backgroundColor: theme.pine,
      borderColor: theme.pine,
    },
    currencyChipPressed: {
      opacity: 0.85,
    },
    currencyChipSymbol: {
      color: theme.ink,
      fontSize: 13,
      fontWeight: '800',
    },
    currencyChipCode: {
      color: theme.muted,
      fontSize: 12,
      fontWeight: '700',
    },
    currencyChipTextActive: {
      color: theme.surface,
    },
  });
