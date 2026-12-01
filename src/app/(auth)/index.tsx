import { MoneyThemeColors, useMoneyTheme } from '@/constants/money-theme';
import { useAppData } from '@/context/app-context';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const { signIn, continueAsGuest, loading } = useAppData();
  const [busyAction, setBusyAction] = useState<'guest' | 'google' | null>(null);

  const handleContinueAsGuest = async () => {
    if (loading || busyAction) return;
    setBusyAction('guest');
    try {
      await continueAsGuest();
      router.replace('/(app)');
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
      router.replace('/(app)');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to start Google sign-in.';
      Alert.alert('Google sign-in unavailable', message);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.page}>
        <Brand />
        <Hero />
        <FeatureList />
        <SignInSection
          handleContinueAsGuest={handleContinueAsGuest}
          handleGoogleSignIn={handleGoogleSignIn}
          loading={loading}
          busyAction={busyAction}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const Brand = () => {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.brand}>
      <View style={styles.brandMark}>
        <View style={styles.markLineLong} />
        <View style={styles.markLineShort} />
        <View style={styles.markLineLong} />
      </View>
      <View style={styles.brandCopy}>
        <Text style={styles.brandName}>MONEY TRACKER</Text>
        <Text style={styles.brandLabel}>PERSONAL FINANCE</Text>
      </View>
    </View>
  );
};

const Hero = () => {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.hero}>
      <Text style={styles.eyebrow}>KNOW WHERE IT GOES</Text>
      <Text style={styles.title}>Big amount in.{'\n'}Small amounts out.</Text>
      <Text style={styles.subtitle}>Break any lump sum into items. Track each one.</Text>
      <View style={styles.accentRule}>
        <View style={styles.accentPrimary} />
        <View style={styles.accentSecondary} />
      </View>
    </View>
  );
};

const FeatureList = () => {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.featureList}>
      <FeatureRow
        title="Break it down"
        body="One big amount, small named items."
        mark={
          <>
            <View style={[styles.featureBar, styles.featureBarFull]} />
            <View style={[styles.featureBar, styles.featureBarMid]} />
            <View style={[styles.featureBar, styles.featureBarSmall]} />
          </>
        }
      />
      <FeatureRow
        title="Paid or pending"
        body="Always know what’s left."
        mark={
          <View style={styles.featureCheckWrap}>
            <Text style={styles.featureCheck}>✓</Text>
          </View>
        }
      />
      <FeatureRow
        title="Pay via UPI"
        body="Pay in your UPI app. Confirm here."
        mark={<Text style={styles.featureRupee}>₹</Text>}
      />
    </View>
  );
};

const FeatureRow = ({ title, body, mark }: { title: string; body: string; mark: React.ReactNode }) => {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  return (
    <View style={styles.featureRow}>
      <View style={styles.featureMark}>{mark}</View>
      <View style={styles.featureCopy}>
        <Text style={styles.featureTitle}>{title}</Text>
        <Text style={styles.featureBody}>{body}</Text>
      </View>
    </View>
  );
};

const SignInSection = ({
  handleContinueAsGuest,
  handleGoogleSignIn,
  loading,
  busyAction,
}: {
  handleContinueAsGuest: () => void;
  handleGoogleSignIn: () => void;
  loading: boolean;
  busyAction: 'guest' | 'google' | null;
}) => {
  const theme = useMoneyTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);
  const isDisabled = loading || busyAction !== null;

  return (
    <View style={styles.signIn}>
      <View style={styles.divider} />
      <Text style={styles.welcome}>Start tracking</Text>
      <Text style={styles.instruction}>
        Start right away on this device, or sign in with Google to sync everywhere.
      </Text>
      <View style={styles.buttonStack}>
        <Pressable
          style={({ pressed }) => [
            styles.primaryActionButton,
            pressed && !isDisabled && styles.googleButtonPressed,
            isDisabled && styles.buttonDisabled,
          ]}
          onPress={handleContinueAsGuest}
          disabled={isDisabled}
          accessibilityRole="button"
        >
          {busyAction === 'guest' ? (
            <ActivityIndicator size="small" color={theme.surface} />
          ) : (
            <>
              <Text style={styles.googleButtonText}>Continue without an account</Text>
              <Text style={styles.buttonArrow}>›</Text>
            </>
          )}
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.googleSecondaryButton,
            pressed && !isDisabled && styles.googleSecondaryPressed,
            isDisabled && styles.buttonDisabled,
          ]}
          onPress={handleGoogleSignIn}
          disabled={isDisabled}
          accessibilityRole="button"
        >
          {busyAction === 'google' ? (
            <ActivityIndicator size="small" color={theme.pine} />
          ) : (
            <>
              <Text style={styles.googleMarkSecondary}>G</Text>
              <Text style={styles.googleSecondaryText}>Continue with Google</Text>
              <Text style={styles.buttonArrowSecondary}>›</Text>
            </>
          )}
        </Pressable>
      </View>
      <Text style={styles.securityNote}>NO ACCOUNT REQUIRED  /  SYNC OPTIONAL</Text>
    </View>
  );
};

const makeStyles = (theme: MoneyThemeColors) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.canvas,
  },
  page: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 30,
    paddingBottom: 32,
    backgroundColor: theme.canvas,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 4,
    backgroundColor: theme.pine,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 10,
    gap: 4,
  },
  markLineLong: {
    width: 21,
    height: 2,
    backgroundColor: theme.sand,
  },
  markLineShort: {
    width: 14,
    height: 2,
    backgroundColor: theme.sand,
  },
  brandCopy: {
    gap: 3,
  },
  brandName: {
    color: theme.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  brandLabel: {
    color: theme.muted,
    fontSize: 9,
    fontWeight: '700',
  },
  hero: {
    marginTop: 44,
    gap: 14,
  },
  eyebrow: {
    color: theme.clay,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    maxWidth: 340,
    color: theme.ink,
    fontFamily: 'serif',
    fontSize: 40,
    fontWeight: '500',
    lineHeight: 47,
  },
  subtitle: {
    maxWidth: 330,
    color: theme.muted,
    fontSize: 15,
    lineHeight: 23,
  },
  accentRule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  accentPrimary: {
    width: 34,
    height: 3,
    backgroundColor: theme.clay,
  },
  accentSecondary: {
    width: 14,
    height: 3,
    backgroundColor: theme.sand,
  },
  featureList: {
    marginTop: 34,
    gap: 18,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  featureMark: {
    width: 36,
    height: 36,
    borderRadius: 5,
    backgroundColor: theme.surfaceSoft,
    borderWidth: 1,
    borderColor: theme.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureBar: {
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.pine,
    alignSelf: 'flex-start',
    marginLeft: 9,
  },
  featureBarFull: {
    width: 18,
  },
  featureBarMid: {
    width: 12,
    marginTop: 3,
  },
  featureBarSmall: {
    width: 7,
    marginTop: 3,
  },
  featureCheckWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: theme.paid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCheck: {
    color: theme.surface,
    fontSize: 11,
    fontWeight: '900',
  },
  featureRupee: {
    color: theme.clay,
    fontSize: 17,
    fontWeight: '800',
  },
  featureCopy: {
    flex: 1,
    gap: 2,
  },
  featureTitle: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  featureBody: {
    color: theme.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  signIn: {
    marginTop: 40,
  },
  divider: {
    height: 1,
    backgroundColor: theme.line,
    marginBottom: 24,
  },
  welcome: {
    color: theme.ink,
    fontSize: 23,
    fontWeight: '700',
  },
  instruction: {
    color: theme.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 5,
    marginBottom: 20,
  },
  buttonStack: {
    gap: 10,
  },
  primaryActionButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 5,
    backgroundColor: theme.pine,
  },
  googleButtonPressed: {
    backgroundColor: theme.pinePressed,
  },
  googleSecondaryButton: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: 5,
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.line,
  },
  googleSecondaryPressed: {
    backgroundColor: theme.surfaceSoft,
  },
  googleMarkSecondary: {
    position: 'absolute',
    left: 18,
    color: theme.pine,
    fontSize: 18,
    fontWeight: '700',
  },
  googleButtonText: {
    color: theme.surface,
    fontSize: 15,
    fontWeight: '700',
  },
  googleSecondaryText: {
    color: theme.ink,
    fontSize: 15,
    fontWeight: '700',
  },
  buttonArrow: {
    position: 'absolute',
    right: 18,
    color: theme.sand,
    fontSize: 25,
    lineHeight: 28,
  },
  buttonArrowSecondary: {
    position: 'absolute',
    right: 18,
    color: theme.muted,
    fontSize: 24,
    lineHeight: 28,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  securityNote: {
    marginTop: 18,
    color: theme.quiet,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
  },
});