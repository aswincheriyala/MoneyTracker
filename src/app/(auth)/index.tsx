import { CurrencyPickerModal } from '@/components/currency-picker-modal';
import {
  getCardElevation,
  MoneyThemeColors,
  Radii,
  useMoneyTheme,
} from '@/constants/money-theme';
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

  // Calm staggered entrance values (no bouncing)
  const brandEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const heroEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const cardEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const rowOneEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const rowTwoEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const currencyEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const dockEntrance = useSharedValue(reduceMotion ? 1 : 0);
  const progressFill = useSharedValue(reduceMotion ? 0.75 : 0);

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

    brandEntrance.value = withTiming(1, { duration: 480, easing: calmEase });
    heroEntrance.value = withDelay(80, withTiming(1, { duration: 560, easing: calmEase }));
    cardEntrance.value = withDelay(160, withTiming(1, { duration: 640, easing: calmEase }));
    rowOneEntrance.value = withDelay(280, withTiming(1, { duration: 460, easing: calmEase }));
    rowTwoEntrance.value = withDelay(360, withTiming(1, { duration: 460, easing: calmEase }));
    currencyEntrance.value = withDelay(260, withTiming(1, { duration: 520, easing: calmEase }));
    dockEntrance.value = withDelay(360, withTiming(1, { duration: 560, easing: calmEase }));
    progressFill.value = withDelay(320, withTiming(0.75, { duration: 850, easing: calmEase }));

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
      650,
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
      { translateY: interpolate(orbBreath.value, [0, 1], [-10, 14]) },
      { translateX: interpolate(orbBreath.value, [0, 1], [6, -8]) },
      { scale: interpolate(orbBreath.value, [0, 1], [0.96, 1.05]) },
    ],
  }));

  const orbBottomStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(orbCounter.value, [0, 1], [12, -12]) },
      { translateX: interpolate(orbCounter.value, [0, 1], [-8, 8]) },
      { scale: interpolate(orbCounter.value, [0, 1], [1.04, 0.96]) },
    ],
  }));

  const brandStyle = useAnimatedStyle(() => ({
    opacity: brandEntrance.value,
    transform: [{ translateY: interpolate(brandEntrance.value, [0, 1], [10, 0]) }],
  }));

  const heroStyle = useAnimatedStyle(() => ({
    opacity: heroEntrance.value,
    transform: [{ translateY: interpolate(heroEntrance.value, [0, 1], [16, 0]) }],
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardEntrance.value,
    transform: [
      {
        translateY:
          interpolate(cardEntrance.value, [0, 1], [20, 0]) +
          interpolate(cardFloat.value, [0, 1], [0, -4]),
      },
      { scale: interpolate(cardEntrance.value, [0, 1], [0.968, 1]) * cardPulse.value },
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
    transform: [{ translateY: interpolate(currencyEntrance.value, [0, 1], [12, 0]) }],
  }));

  const dockStyle = useAnimatedStyle(() => ({
    opacity: dockEntrance.value,
    transform: [{ translateY: interpolate(dockEntrance.value, [0, 1], [16, 0]) }],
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
      {/* Ambient Colorful Background Auras */}
      <View style={[StyleSheet.absoluteFill, styles.ambientLayer]} pointerEvents="none">
        <Animated.View style={[styles.ambientOrbTop, orbTopStyle]} />
        <Animated.View style={[styles.ambientOrbBottom, orbBottomStyle]} />
      </View>

      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Brand Header */}
        <Animated.View style={[styles.brandRow, brandStyle]}>
          <View style={styles.brandMark}>
            <Feather name="layers" size={16} color={theme.onHero} />
          </View>
          <Text style={styles.brandName}>MONEYTRACKER</Text>
          <View style={styles.brandTag}>
            <Text style={styles.brandTagText}>LEDGER + NOTES</Text>
          </View>
        </Animated.View>

        {/* Hero & Interactive Gradient Ledger Preview */}
        <View style={styles.centerBlock}>
          <Animated.View style={[styles.hero, heroStyle]}>
            <Text style={styles.title}>
              Clarity for every{'\n'}
              <Text style={styles.titleAccent}>payment & note.</Text>
            </Text>
            <Text style={styles.subtitle}>
              {currency.code === 'INR'
                ? 'Organize bills, split budgets, pay directly via UPI, and capture rich notes.'
                : 'Organize bills, track budgets, stay on top of payments, and capture rich notes.'}
            </Text>
          </Animated.View>

          <Animated.View style={[styles.previewCard, cardStyle]}>
            <View style={styles.previewHeader}>
              <View>
                <Text style={styles.previewEyebrow}>MONTHLY BILLS</Text>
                <Text style={styles.previewTotal}>{formatCurrency(2400000, currency.code)}</Text>
              </View>
              <View style={styles.previewPctPill}>
                <Text style={styles.previewProgressText}>75% paid</Text>
              </View>
            </View>

            <View style={styles.previewProgressTrack}>
              <Animated.View style={[styles.previewProgressFill, progressFillStyle]} />
            </View>

            <View style={styles.previewRows}>
              <Animated.View style={[styles.previewItem, rowOneStyle]}>
                <View style={styles.previewItemLeft}>
                  <View style={[styles.previewStatusDot, styles.previewDotPaid]} />
                  <Text style={styles.previewItemTitle}>House Rent</Text>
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
                    !QUICK_CURRENCY_CODES.includes(currency.code)
                      ? theme.onPrimary
                      : theme.textSecondary
                  }
                />
              </Pressable>
            </View>
          </Animated.View>
        </View>

        {/* Action Dock */}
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
                <ActivityIndicator size="small" color={theme.onHero} />
              ) : (
                <View style={styles.buttonInner}>
                  <Text style={styles.primaryButtonText}>Continue as guest</Text>
                  <Feather name="arrow-right" size={18} color={theme.heroPositive} />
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
                <ActivityIndicator size="small" color={theme.primary} />
              ) : (
                <View style={styles.buttonInner}>
                  <View style={styles.googleBadge}>
                    <Text style={styles.googleMark}>G</Text>
                  </View>
                  <Text style={styles.secondaryButtonText}>Continue with Google</Text>
                  <Feather name="chevron-right" size={18} color={theme.textSecondary} />
                </View>
              )}
            </Pressable>
          </Animated.View>

          <Text style={styles.footerNote}>Private on this device · Sync safely anytime</Text>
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
      backgroundColor: theme.background,
    },
    ambientLayer: {
      overflow: 'hidden',
    },
    ambientOrbTop: {
      position: 'absolute',
      top: -90,
      right: -80,
      width: 280,
      height: 280,
      borderRadius: 140,
      backgroundColor: theme.primarySoft,
      opacity: theme.mode === 'dark' ? 0.45 : 0.85,
    },
    ambientOrbBottom: {
      position: 'absolute',
      bottom: -80,
      left: -80,
      width: 240,
      height: 240,
      borderRadius: 120,
      backgroundColor: theme.notesSoft,
      opacity: theme.mode === 'dark' ? 0.38 : 0.75,
    },
    page: {
      flexGrow: 1,
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingTop: 14,
      paddingBottom: 24,
      gap: 20,
    },

    /* Brand */
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    brandMark: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandName: {
      color: theme.textPrimary,
      fontSize: 13,
      fontWeight: '800',
      letterSpacing: 1.2,
    },
    brandTag: {
      marginLeft: 'auto',
      backgroundColor: theme.notesSoft,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 3.5,
    },
    brandTagText: {
      color: theme.notes,
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.7,
    },

    centerBlock: {
      gap: 18,
    },
    hero: {
      gap: 8,
    },
    title: {
      color: theme.textPrimary,
      fontSize: 33,
      fontWeight: '800',
      lineHeight: 39,
      letterSpacing: -0.9,
    },
    titleAccent: {
      color: theme.primaryText,
    },
    subtitle: {
      color: theme.textSecondary,
      fontSize: 14.5,
      lineHeight: 21,
      maxWidth: 330,
    },

    /* Gradient Preview Card */
    previewCard: {
      backgroundColor: theme.gradients.heroAuthFallback,
      experimental_backgroundImage: theme.gradients.heroAuth,
      borderRadius: Radii.hero,
      padding: 18,
      gap: 13,
      ...getCardElevation(theme, 'hero'),
    },
    previewHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    previewEyebrow: {
      color: theme.onHeroMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.9,
    },
    previewTotal: {
      color: theme.onHero,
      fontSize: 27,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.7,
      marginTop: 2,
    },
    previewPctPill: {
      backgroundColor: 'rgba(16, 185, 129, 0.25)',
      borderRadius: Radii.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    previewProgressText: {
      color: theme.heroPositive,
      fontSize: 11.5,
      fontWeight: '800',
    },
    previewProgressTrack: {
      height: 7,
      borderRadius: 4,
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      overflow: 'hidden',
    },
    previewProgressFill: {
      height: '100%',
      backgroundColor: theme.heroPositive,
      borderRadius: 4,
    },
    previewRows: {
      backgroundColor: 'rgba(255, 255, 255, 0.11)',
      borderRadius: Radii.lg,
      paddingHorizontal: 13,
      paddingVertical: 6,
    },
    previewItem: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 9,
      gap: 8,
    },
    previewDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: 'rgba(255, 255, 255, 0.16)',
    },
    previewItemLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      flex: 1,
    },
    previewStatusDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    previewDotPaid: {
      backgroundColor: theme.heroPositive,
    },
    previewDotPending: {
      backgroundColor: theme.heroWarning,
    },
    pendingDotWrap: {
      width: 14,
      height: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pendingHalo: {
      position: 'absolute',
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: theme.heroWarning,
    },
    previewItemTitle: {
      color: theme.onHero,
      fontSize: 14,
      fontWeight: '700',
    },
    previewItemRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    previewItemAmount: {
      color: theme.onHero,
      fontSize: 13.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    paidChip: {
      backgroundColor: 'rgba(16, 185, 129, 0.28)',
      borderRadius: Radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 2.5,
    },
    paidChipText: {
      color: theme.heroPositive,
      fontSize: 9.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    upiChip: {
      backgroundColor: theme.onHero,
      borderRadius: Radii.pill,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    upiChipText: {
      color: theme.gradients.heroFinanceFallback,
      fontSize: 10,
      fontWeight: '800',
    },

    /* Currency */
    currencySection: {
      gap: 8,
    },
    currencyHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    currencyLabel: {
      color: theme.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      letterSpacing: 0.85,
    },
    currencySelectedName: {
      color: theme.primaryText,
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
      gap: 4,
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 1,
      borderColor: theme.divider,
      paddingHorizontal: 12,
      paddingVertical: 7.5,
    },
    currencyChipActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    currencyChipPressed: {
      opacity: 0.82,
    },
    currencyChipSymbol: {
      color: theme.textPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    currencyChipCode: {
      color: theme.textSecondary,
      fontSize: 12,
      fontWeight: '700',
    },
    currencyChipTextActive: {
      color: theme.onPrimary,
    },

    /* Actions */
    actionSection: {
      gap: 10,
    },
    primaryButton: {
      minHeight: 54,
      borderRadius: Radii.lg,
      backgroundColor: theme.gradients.heroFinanceFallback,
      experimental_backgroundImage: theme.gradients.heroFinance,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 18,
      ...getCardElevation(theme, 'hero'),
    },
    primaryButtonPressed: {
      opacity: 0.9,
    },
    primaryButtonText: {
      color: theme.onHero,
      fontSize: 15.5,
      fontWeight: '800',
    },
    secondaryButton: {
      minHeight: 52,
      borderRadius: Radii.lg,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.divider,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: 18,
      ...getCardElevation(theme, 'subtle'),
    },
    secondaryButtonPressed: {
      backgroundColor: theme.surfaceSoft,
    },
    googleBadge: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: theme.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    googleMark: {
      color: theme.primaryText,
      fontSize: 13,
      fontWeight: '900',
    },
    secondaryButtonText: {
      flex: 1,
      textAlign: 'center',
      color: theme.textPrimary,
      fontSize: 15,
      fontWeight: '700',
    },
    buttonInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      width: '100%',
      gap: 10,
    },
    buttonDisabled: {
      opacity: 0.6,
    },
    footerNote: {
      color: theme.textTertiary,
      fontSize: 11.5,
      textAlign: 'center',
      fontWeight: '600',
      marginTop: 2,
    },
  });
