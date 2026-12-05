import { useColorScheme } from '@/hooks/use-color-scheme';
import { useThemePreference } from '@/lib/theme-preference';
import type { TextNoteColor } from '@/types/finance';
import { Platform, type ViewStyle } from 'react-native';

export type NoteTintTokens = {
  background: string;
  border: string;
  accent: string;
  badgeBg: string;
  badgeText: string;
};

export type ThemeGradients = {
  heroFinance: string;
  heroFinanceFallback: string;
  heroNotes: string;
  heroNotesFallback: string;
  heroAuth: string;
  heroAuthFallback: string;
  incomeTint: string;
  expenseTint: string;
  pendingTint: string;
  notesTint: string;
};

export type MoneyThemeColors = {
  mode: 'light' | 'dark';

  // Core Semantic Tokens
  primary: string;
  primaryPressed: string;
  primaryText: string;
  primarySoft: string;
  onPrimary: string;

  secondary: string;
  secondarySoft: string;
  onSecondary: string;

  background: string;
  surface: string;
  elevatedSurface: string;
  surfaceSoft: string;
  inputBg: string;
  inputBorder: string;
  divider: string;

  income: string;
  incomeBright: string;
  incomeSoft: string;

  expense: string;
  expenseBright: string;
  expenseSoft: string;

  savings: string;
  savingsSoft: string;

  notes: string;
  notesPressed: string;
  notesSoft: string;

  warning: string;
  warningSoft: string;
  success: string;
  successSoft: string;
  error: string;
  errorSoft: string;
  info: string;
  infoSoft: string;

  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  icon: string;
  overlay: string;

  // Semantic Borders & On-Gradient Surface Tokens
  incomeBorder: string;
  warningBorder: string;
  errorBorder: string;
  onHero: string;
  onHeroMuted: string;
  heroPositive: string;
  heroWarning: string;
  heroInfo: string;
  heroDangerText: string;

  // Expressive Gradients & Series
  gradients: ThemeGradients;
  chartPalette: readonly [string, string, string, string, string, string];
  noteTints: Record<TextNoteColor, NoteTintTokens>;

  // Backwards-compatible semantic aliases
  canvas: string;
  ink: string;
  muted: string;
  quiet: string;
  line: string;
  pine: string;
  pinePressed: string;
  clay: string;
  sand: string;
  paid: string;
  paidSoft: string;
  pending: string;
  pendingSoft: string;
  danger: string;
  dangerSoft: string;
};

const LightMoneyTheme: MoneyThemeColors = {
  mode: 'light',

  primary: '#4F46E5',
  primaryPressed: '#4338CA',
  primaryText: '#4338CA',
  primarySoft: '#EEF2FF',
  onPrimary: '#FFFFFF',

  secondary: '#0EA5E9',
  secondarySoft: '#E0F2FE',
  onSecondary: '#FFFFFF',

  background: '#F4F6FC',
  surface: '#FFFFFF',
  elevatedSurface: '#FFFFFF',
  surfaceSoft: '#EAEEFA',
  inputBg: '#F8FAFF',
  inputBorder: '#DCE2F2',
  divider: '#E2E7F4',

  income: '#059669',
  incomeBright: '#10B981',
  incomeSoft: '#ECFDF5',

  expense: '#E11D48',
  expenseBright: '#F43F5E',
  expenseSoft: '#FFF1F2',

  savings: '#F59E0B',
  savingsSoft: '#FEF3C7',

  notes: '#7C3AED',
  notesPressed: '#6D28D9',
  notesSoft: '#F3EEFF',

  warning: '#D97706',
  warningSoft: '#FFFBEB',
  success: '#059669',
  successSoft: '#ECFDF5',
  error: '#E11D48',
  errorSoft: '#FFF1F2',
  info: '#0284C7',
  infoSoft: '#E0F2FE',

  textPrimary: '#111834',
  textSecondary: '#5B647D',
  textTertiary: '#8D96AE',
  icon: '#475569',
  overlay: 'rgba(15, 23, 42, 0.48)',

  incomeBorder: '#BDEFD9',
  warningBorder: '#FDE68A',
  errorBorder: '#FECDD3',
  onHero: '#FFFFFF',
  onHeroMuted: '#E0E7FF',
  heroPositive: '#6EE7B7',
  heroWarning: '#FDE68A',
  heroInfo: '#BAE6FD',
  heroDangerText: '#FECDD3',

  gradients: {
    heroFinance: 'linear-gradient(135deg, #3730A3 0%, #5B21B6 55%, #0284C7 115%)',
    heroFinanceFallback: '#4338CA',
    heroNotes: 'linear-gradient(135deg, #6D28D9 0%, #4F46E5 62%, #7C3AED 100%)',
    heroNotesFallback: '#6D28D9',
    heroAuth: 'linear-gradient(145deg, #312E81 0%, #4F46E5 58%, #7C3AED 100%)',
    heroAuthFallback: '#4338CA',
    incomeTint: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
    expenseTint: 'linear-gradient(135deg, #FFF1F2 0%, #FFE4E6 100%)',
    pendingTint: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
    notesTint: 'linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)',
  },

  chartPalette: ['#4F46E5', '#10B981', '#0EA5E9', '#F43F5E', '#8B5CF6', '#F59E0B'],

  noteTints: {
    default: {
      background: '#FFFFFF',
      border: '#E2E7F4',
      accent: '#6366F1',
      badgeBg: '#EEF2FF',
      badgeText: '#4338CA',
    },
    pine: {
      background: '#F0FDF8',
      border: '#BDEFD9',
      accent: '#10B981',
      badgeBg: '#D1FAE5',
      badgeText: '#047857',
    },
    sand: {
      background: '#FFFDF2',
      border: '#FDE68A',
      accent: '#F59E0B',
      badgeBg: '#FEF3C7',
      badgeText: '#B45309',
    },
    clay: {
      background: '#FFF5F6',
      border: '#FECDD3',
      accent: '#F43F5E',
      badgeBg: '#FFE4E6',
      badgeText: '#BE123C',
    },
    lavender: {
      background: '#F7F4FF',
      border: '#DDD6FE',
      accent: '#8B5CF6',
      badgeBg: '#EDE9FE',
      badgeText: '#6D28D9',
    },
    sky: {
      background: '#F2FAFF',
      border: '#BAE6FD',
      accent: '#0EA5E9',
      badgeBg: '#E0F2FE',
      badgeText: '#0369A1',
    },
  },

  canvas: '#F4F6FC',
  ink: '#111834',
  muted: '#5B647D',
  quiet: '#8D96AE',
  line: '#E2E7F4',
  pine: '#4F46E5',
  pinePressed: '#4338CA',
  clay: '#F43F5E',
  sand: '#F59E0B',
  paid: '#059669',
  paidSoft: '#ECFDF5',
  pending: '#D97706',
  pendingSoft: '#FFFBEB',
  danger: '#E11D48',
  dangerSoft: '#FFF1F2',
};

const DarkMoneyTheme: MoneyThemeColors = {
  mode: 'dark',

  primary: '#6366F1',
  primaryPressed: '#4F46E5',
  primaryText: '#A5B4FC',
  primarySoft: '#1E2449',
  onPrimary: '#FFFFFF',

  secondary: '#38BDF8',
  secondarySoft: '#122940',
  onSecondary: '#081421',

  background: '#0B101D',
  surface: '#131B2E',
  elevatedSurface: '#1B253E',
  surfaceSoft: '#1D2742',
  inputBg: '#0F1626',
  inputBorder: '#2A3758',
  divider: '#24304E',

  income: '#34D399',
  incomeBright: '#10B981',
  incomeSoft: '#102D27',

  expense: '#FB7185',
  expenseBright: '#F43F5E',
  expenseSoft: '#331825',

  savings: '#FBBF24',
  savingsSoft: '#302312',

  notes: '#A78BFA',
  notesPressed: '#8B5CF6',
  notesSoft: '#241B44',

  warning: '#FBBF24',
  warningSoft: '#302312',
  success: '#34D399',
  successSoft: '#102D27',
  error: '#FB7185',
  errorSoft: '#331825',
  info: '#38BDF8',
  infoSoft: '#122940',

  textPrimary: '#F1F5FF',
  textSecondary: '#9CA8C7',
  textTertiary: '#687699',
  icon: '#CBD5F0',
  overlay: 'rgba(3, 6, 15, 0.72)',

  incomeBorder: '#1E463C',
  warningBorder: '#4D3B1B',
  errorBorder: '#52253A',
  onHero: '#FFFFFF',
  onHeroMuted: '#DDD6FE',
  heroPositive: '#6EE7B7',
  heroWarning: '#FBBF24',
  heroInfo: '#BAE6FD',
  heroDangerText: '#FECDD3',

  gradients: {
    heroFinance: 'linear-gradient(135deg, #272262 0%, #3E1F74 56%, #0D3C61 115%)',
    heroFinanceFallback: '#272262',
    heroNotes: 'linear-gradient(135deg, #351D69 0%, #242161 100%)',
    heroNotesFallback: '#351D69',
    heroAuth: 'linear-gradient(145deg, #1A1747 0%, #2D2670 60%, #441D7A 100%)',
    heroAuthFallback: '#2D2670',
    incomeTint: 'linear-gradient(135deg, #102A24 0%, #11352D 100%)',
    expenseTint: 'linear-gradient(135deg, #2E1621 0%, #3C1B2A 100%)',
    pendingTint: 'linear-gradient(135deg, #2B2011 0%, #382811 100%)',
    notesTint: 'linear-gradient(135deg, #20183B 0%, #2B1F4E 100%)',
  },

  chartPalette: ['#818CF8', '#34D399', '#38BDF8', '#FB7185', '#A78BFA', '#FBBF24'],

  noteTints: {
    default: {
      background: '#131B2E',
      border: '#253252',
      accent: '#818CF8',
      badgeBg: '#1E2449',
      badgeText: '#A5B4FC',
    },
    pine: {
      background: '#112521',
      border: '#1E463C',
      accent: '#34D399',
      badgeBg: '#16382F',
      badgeText: '#6EE7B7',
    },
    sand: {
      background: '#241D12',
      border: '#4D3B1B',
      accent: '#FBBF24',
      badgeBg: '#382B14',
      badgeText: '#FDE68A',
    },
    clay: {
      background: '#27151F',
      border: '#52253A',
      accent: '#FB7185',
      badgeBg: '#3D1B2C',
      badgeText: '#FDA4AF',
    },
    lavender: {
      background: '#1E1835',
      border: '#3C2E6B',
      accent: '#A78BFA',
      badgeBg: '#2C2152',
      badgeText: '#C4B5FD',
    },
    sky: {
      background: '#122233',
      border: '#204263',
      accent: '#38BDF8',
      badgeBg: '#17314B',
      badgeText: '#7DD3FC',
    },
  },

  canvas: '#0B101D',
  ink: '#F1F5FF',
  muted: '#9CA8C7',
  quiet: '#687699',
  line: '#24304E',
  pine: '#6366F1',
  pinePressed: '#4F46E5',
  clay: '#FB7185',
  sand: '#FBBF24',
  paid: '#34D399',
  paidSoft: '#102D27',
  pending: '#FBBF24',
  pendingSoft: '#302312',
  danger: '#FB7185',
  dangerSoft: '#331825',
};

export const Radii = {
  xs: 8,
  sm: 11,
  md: 14,
  lg: 18,
  xl: 20,
  hero: 24,
  pill: 999,
} as const;

export const Space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export function getCardElevation(theme: MoneyThemeColors, level: 'subtle' | 'card' | 'hero' = 'card'): ViewStyle {
  if (theme.mode === 'dark') {
    return Platform.select<ViewStyle>({
      ios: {
        shadowColor: '#000000',
        shadowOffset: { width: 0, height: level === 'hero' ? 10 : 4 },
        shadowOpacity: level === 'hero' ? 0.36 : 0.22,
        shadowRadius: level === 'hero' ? 18 : 10,
      },
      android: {
        elevation: level === 'hero' ? 8 : level === 'card' ? 3 : 1,
      },
      default: {},
    }) ?? {};
  }

  return Platform.select<ViewStyle>({
    ios: {
      shadowColor: level === 'hero' ? '#312E81' : '#1E293B',
      shadowOffset: { width: 0, height: level === 'hero' ? 12 : level === 'card' ? 4 : 2 },
      shadowOpacity: level === 'hero' ? 0.22 : level === 'card' ? 0.06 : 0.04,
      shadowRadius: level === 'hero' ? 20 : level === 'card' ? 12 : 6,
    },
    android: {
      elevation: level === 'hero' ? 8 : level === 'card' ? 2 : 1,
    },
    default: {},
  }) ?? {};
}

/** @deprecated Use useMoneyTheme() inside components for dark-mode support. Static light palette kept for module-level usage. */
export const MoneyTheme = LightMoneyTheme;

export function getMoneyTheme(
  scheme: 'light' | 'dark' | 'unspecified' | null | undefined,
): MoneyThemeColors {
  return scheme === 'dark' ? DarkMoneyTheme : LightMoneyTheme;
}

export function useMoneyTheme(): MoneyThemeColors {
  const systemScheme = useColorScheme();
  const [preference] = useThemePreference();
  const resolved = preference === 'system' ? systemScheme : preference;
  return resolved === 'dark' ? DarkMoneyTheme : LightMoneyTheme;
}
