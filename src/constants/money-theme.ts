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
  progressIncome: string;
  progressPrimary: string;
};

export type MoneyThemeColors = {
  mode: 'light' | 'dark';

  // Brand Identity
  primary: string;
  primaryPressed: string;
  primaryBright: string;
  primaryDeep: string;
  primaryText: string;
  primarySoft: string;
  primaryBorder: string;
  onPrimary: string;

  secondary: string;
  secondarySoft: string;
  onSecondary: string;

  // Surface Hierarchy
  background: string;
  secondaryBackground: string;
  surface: string;
  elevatedSurface: string;
  surfaceSoft: string;
  inputBg: string;
  inputBorder: string;
  divider: string;

  // Financial Semantics
  income: string;
  incomeBright: string;
  incomeSoft: string;
  incomeBorder: string;
  incomeActionBg: string;
  onIncomeAction: string;

  expense: string;
  expenseBright: string;
  expenseSoft: string;
  expenseBorder: string;

  savings: string;
  savingsSoft: string;

  // Notes & Accents
  notes: string;
  notesPressed: string;
  notesSoft: string;
  notesBorder: string;

  warning: string;
  warningSoft: string;
  warningBorder: string;
  success: string;
  successSoft: string;
  error: string;
  errorSoft: string;
  errorBorder: string;
  info: string;
  infoSoft: string;
  infoBorder: string;
  neonBlue: string;
  neonPink: string;

  // Text & Structural
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  icon: string;
  overlay: string;

  // On-Hero Surface Tokens
  onHero: string;
  onHeroMuted: string;
  heroPositive: string;
  heroWarning: string;
  heroInfo: string;
  heroDangerText: string;

  // Gradients & Data Palette
  gradients: ThemeGradients;
  chartPalette: readonly [string, string, string, string, string, string];
  noteTints: Record<TextNoteColor, NoteTintTokens>;

  // Compatibility Aliases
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

const DarkMoneyTheme: MoneyThemeColors = {
  mode: 'dark',

  primary: '#7C3AED',
  primaryPressed: '#6D28D9',
  primaryBright: '#8B5CF6',
  primaryDeep: '#312E81',
  primaryText: '#C4B5FD',
  primarySoft: 'rgba(139, 92, 246, 0.16)',
  primaryBorder: 'rgba(168, 85, 247, 0.45)',
  onPrimary: '#FFFFFF',

  secondary: '#22D3EE',
  secondarySoft: 'rgba(34, 211, 238, 0.14)',
  onSecondary: '#080B14',

  background: '#080B14',
  secondaryBackground: '#0D1220',
  surface: '#121A2A',
  elevatedSurface: '#192337',
  surfaceSoft: '#162033',
  inputBg: '#0D1322',
  inputBorder: '#25334A',
  divider: '#25334A',

  income: '#34F5A5',
  incomeBright: '#10B981',
  incomeSoft: 'rgba(52, 245, 165, 0.11)',
  incomeBorder: 'rgba(52, 245, 165, 0.32)',
  incomeActionBg: '#34F5A5',
  onIncomeAction: '#052419',

  expense: '#FF647C',
  expenseBright: '#F472B6',
  expenseSoft: 'rgba(255, 100, 124, 0.12)',
  expenseBorder: 'rgba(255, 100, 124, 0.34)',

  savings: '#34F5A5',
  savingsSoft: 'rgba(52, 245, 165, 0.12)',

  notes: '#A855F7',
  notesPressed: '#9333EA',
  notesSoft: 'rgba(168, 85, 247, 0.15)',
  notesBorder: 'rgba(168, 85, 247, 0.36)',

  warning: '#FF9F43',
  warningSoft: 'rgba(255, 159, 67, 0.12)',
  warningBorder: 'rgba(255, 159, 67, 0.34)',
  success: '#34F5A5',
  successSoft: 'rgba(52, 245, 165, 0.12)',
  error: '#FF647C',
  errorSoft: 'rgba(255, 100, 124, 0.13)',
  errorBorder: 'rgba(255, 100, 124, 0.36)',
  info: '#22D3EE',
  infoSoft: 'rgba(34, 211, 238, 0.13)',
  infoBorder: 'rgba(34, 211, 238, 0.34)',
  neonBlue: '#3B82F6',
  neonPink: '#F472B6',

  textPrimary: '#F3F6FF',
  textSecondary: '#9AA8C7',
  textTertiary: '#637396',
  icon: '#CBD5F0',
  overlay: 'rgba(4, 6, 13, 0.78)',

  onHero: '#FFFFFF',
  onHeroMuted: '#C7D2FE',
  heroPositive: '#34F5A5',
  heroWarning: '#FF9F43',
  heroInfo: '#22D3EE',
  heroDangerText: '#FF8DA1',

  gradients: {
    heroFinance:
      'radial-gradient(circle at 86% 14%, rgba(34, 211, 238, 0.22) 0%, rgba(168, 85, 247, 0.18) 38%, rgba(8, 11, 20, 0) 74%), linear-gradient(135deg, #2E1065 0%, #312E81 52%, #131B36 100%)',
    heroFinanceFallback: '#271E5C',
    heroNotes:
      'radial-gradient(circle at 84% 18%, rgba(168, 85, 247, 0.22) 0%, rgba(8, 11, 20, 0) 70%), linear-gradient(135deg, #1E133A 0%, #151C36 100%)',
    heroNotesFallback: '#1E133A',
    heroAuth:
      'radial-gradient(circle at 82% 14%, rgba(139, 92, 246, 0.28) 0%, rgba(34, 211, 238, 0.14) 44%, rgba(8, 11, 20, 0) 76%), linear-gradient(145deg, #1E1B4B 0%, #2B1754 56%, #121A2A 100%)',
    heroAuthFallback: '#21194A',
    incomeTint:
      'linear-gradient(135deg, rgba(16, 185, 129, 0.16) 0%, rgba(52, 245, 165, 0.05) 100%)',
    expenseTint:
      'linear-gradient(135deg, rgba(255, 100, 124, 0.16) 0%, rgba(244, 114, 182, 0.06) 100%)',
    pendingTint:
      'linear-gradient(135deg, rgba(255, 159, 67, 0.15) 0%, rgba(255, 100, 124, 0.06) 100%)',
    notesTint:
      'linear-gradient(135deg, rgba(139, 92, 246, 0.16) 0%, rgba(168, 85, 247, 0.05) 100%)',
    progressIncome: 'linear-gradient(90deg, #10B981 0%, #34F5A5 100%)',
    progressPrimary: 'linear-gradient(90deg, #8B5CF6 0%, #22D3EE 100%)',
  },

  chartPalette: ['#8B5CF6', '#34F5A5', '#22D3EE', '#FF647C', '#A855F7', '#FF9F43'],

  noteTints: {
    default: {
      background: '#121A2A',
      border: '#25334A',
      accent: '#8B5CF6',
      badgeBg: 'rgba(139, 92, 246, 0.16)',
      badgeText: '#C4B5FD',
    },
    pine: {
      background: '#0E1F21',
      border: '#1D3E3D',
      accent: '#34F5A5',
      badgeBg: 'rgba(52, 245, 165, 0.14)',
      badgeText: '#6EE7B7',
    },
    sand: {
      background: '#1E1814',
      border: '#3E3121',
      accent: '#FF9F43',
      badgeBg: 'rgba(255, 159, 67, 0.15)',
      badgeText: '#FDBA74',
    },
    clay: {
      background: '#201420',
      border: '#44243A',
      accent: '#FF647C',
      badgeBg: 'rgba(255, 100, 124, 0.15)',
      badgeText: '#FDA4AF',
    },
    lavender: {
      background: '#19142E',
      border: '#35285F',
      accent: '#A855F7',
      badgeBg: 'rgba(168, 85, 247, 0.18)',
      badgeText: '#D8B4FE',
    },
    sky: {
      background: '#0F1C2B',
      border: '#1E3C57',
      accent: '#22D3EE',
      badgeBg: 'rgba(34, 211, 238, 0.15)',
      badgeText: '#67E8F9',
    },
  },

  canvas: '#080B14',
  ink: '#F3F6FF',
  muted: '#9AA8C7',
  quiet: '#637396',
  line: '#25334A',
  pine: '#8B5CF6',
  pinePressed: '#7C3AED',
  clay: '#FF647C',
  sand: '#FF9F43',
  paid: '#34F5A5',
  paidSoft: 'rgba(52, 245, 165, 0.11)',
  pending: '#FF647C',
  pendingSoft: 'rgba(255, 100, 124, 0.12)',
  danger: '#FF647C',
  dangerSoft: 'rgba(255, 100, 124, 0.13)',
};

const LightMoneyTheme: MoneyThemeColors = {
  mode: 'light',

  primary: '#7C3AED',
  primaryPressed: '#6D28D9',
  primaryBright: '#8B5CF6',
  primaryDeep: '#312E81',
  primaryText: '#6D28D9',
  primarySoft: '#F3EEFF',
  primaryBorder: 'rgba(124, 58, 237, 0.28)',
  onPrimary: '#FFFFFF',

  secondary: '#0891B2',
  secondarySoft: '#ECFEFF',
  onSecondary: '#FFFFFF',

  background: '#F6F8FE',
  secondaryBackground: '#EEF2FC',
  surface: '#FFFFFF',
  elevatedSurface: '#FFFFFF',
  surfaceSoft: '#EEF1FB',
  inputBg: '#F8FAFF',
  inputBorder: '#DCE3F5',
  divider: '#E2E8F6',

  income: '#059669',
  incomeBright: '#10B981',
  incomeSoft: '#ECFDF5',
  incomeBorder: '#A7F3D0',
  incomeActionBg: '#047857',
  onIncomeAction: '#FFFFFF',

  expense: '#E11D48',
  expenseBright: '#FF647C',
  expenseSoft: '#FFF1F4',
  expenseBorder: '#FECDD6',

  savings: '#059669',
  savingsSoft: '#ECFDF5',

  notes: '#8B5CF6',
  notesPressed: '#7C3AED',
  notesSoft: '#F5F3FF',
  notesBorder: '#DDD6FE',

  warning: '#EA580C',
  warningSoft: '#FFF7ED',
  warningBorder: '#FED7AA',
  success: '#059669',
  successSoft: '#ECFDF5',
  error: '#E11D48',
  errorSoft: '#FFF1F4',
  errorBorder: '#FECDD6',
  info: '#0891B2',
  infoSoft: '#ECFEFF',
  infoBorder: '#A5F3FC',
  neonBlue: '#2563EB',
  neonPink: '#DB2777',

  textPrimary: '#0F172A',
  textSecondary: '#52607D',
  textTertiary: '#8592AE',
  icon: '#475569',
  overlay: 'rgba(8, 11, 20, 0.52)',

  onHero: '#FFFFFF',
  onHeroMuted: '#DDD6FE',
  heroPositive: '#34F5A5',
  heroWarning: '#FF9F43',
  heroInfo: '#22D3EE',
  heroDangerText: '#FECDD3',

  gradients: {
    heroFinance:
      'radial-gradient(circle at 86% 14%, rgba(34, 211, 238, 0.25) 0%, rgba(168, 85, 247, 0.18) 38%, rgba(49, 46, 129, 0) 74%), linear-gradient(135deg, #4C1D95 0%, #312E81 55%, #1E3A8A 115%)',
    heroFinanceFallback: '#4C1D95',
    heroNotes:
      'radial-gradient(circle at 85% 18%, rgba(168, 85, 247, 0.22) 0%, rgba(49, 46, 129, 0) 70%), linear-gradient(135deg, #6D28D9 0%, #4338CA 100%)',
    heroNotesFallback: '#6D28D9',
    heroAuth:
      'radial-gradient(circle at 80% 12%, rgba(34, 211, 238, 0.2) 0%, rgba(168, 85, 247, 0.18) 42%, rgba(49, 46, 129, 0) 75%), linear-gradient(145deg, #312E81 0%, #5B21B6 60%, #4338CA 100%)',
    heroAuthFallback: '#4338CA',
    incomeTint: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)',
    expenseTint: 'linear-gradient(135deg, #FFF1F4 0%, #FFE4EC 100%)',
    pendingTint: 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)',
    notesTint: 'linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)',
    progressIncome: 'linear-gradient(90deg, #059669 0%, #34F5A5 100%)',
    progressPrimary: 'linear-gradient(90deg, #7C3AED 0%, #06B6D4 100%)',
  },

  chartPalette: ['#7C3AED', '#10B981', '#06B6D4', '#FF647C', '#A855F7', '#FF9F43'],

  noteTints: {
    default: {
      background: '#FFFFFF',
      border: '#E2E8F6',
      accent: '#7C3AED',
      badgeBg: '#F3EEFF',
      badgeText: '#6D28D9',
    },
    pine: {
      background: '#F0FDF8',
      border: '#BDF0DA',
      accent: '#10B981',
      badgeBg: '#D1FAE5',
      badgeText: '#047857',
    },
    sand: {
      background: '#FFF8F1',
      border: '#FED7AA',
      accent: '#FF9F43',
      badgeBg: '#FFEDD5',
      badgeText: '#C2410C',
    },
    clay: {
      background: '#FFF4F6',
      border: '#FECDD6',
      accent: '#FF647C',
      badgeBg: '#FFE4EC',
      badgeText: '#BE123C',
    },
    lavender: {
      background: '#F7F4FF',
      border: '#DDD6FE',
      accent: '#A855F7',
      badgeBg: '#EDE9FE',
      badgeText: '#6D28D9',
    },
    sky: {
      background: '#F0FCFF',
      border: '#A5F3FC',
      accent: '#06B6D4',
      badgeBg: '#CFFAFE',
      badgeText: '#0E7490',
    },
  },

  canvas: '#F6F8FE',
  ink: '#0F172A',
  muted: '#52607D',
  quiet: '#8592AE',
  line: '#E2E8F6',
  pine: '#7C3AED',
  pinePressed: '#6D28D9',
  clay: '#FF647C',
  sand: '#FF9F43',
  paid: '#059669',
  paidSoft: '#ECFDF5',
  pending: '#E11D48',
  pendingSoft: '#FFF1F4',
  danger: '#E11D48',
  dangerSoft: '#FFF1F4',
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

export function getCardElevation(
  theme: MoneyThemeColors,
  level: 'subtle' | 'card' | 'hero' = 'card',
): ViewStyle {
  if (theme.mode === 'dark') {
    const glowColor =
      level === 'hero'
        ? 'rgba(139, 92, 246, 0.28)'
        : level === 'card'
          ? 'rgba(15, 23, 42, 0.48)'
          : 'rgba(8, 11, 20, 0.35)';
    return {
      boxShadow: [
        {
          offsetX: 0,
          offsetY: level === 'hero' ? 8 : 4,
          blurRadius: level === 'hero' ? 24 : level === 'card' ? 12 : 8,
          color: glowColor,
        },
      ],
      ...Platform.select<ViewStyle>({
        android: { elevation: level === 'hero' ? 8 : level === 'card' ? 3 : 1 },
        default: {},
      }),
    };
  }

  return {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: level === 'hero' ? 10 : level === 'card' ? 4 : 2,
        blurRadius: level === 'hero' ? 24 : level === 'card' ? 12 : 6,
        color:
          level === 'hero'
            ? 'rgba(124, 58, 237, 0.22)'
            : 'rgba(15, 23, 42, 0.06)',
      },
    ],
    ...Platform.select<ViewStyle>({
      android: { elevation: level === 'hero' ? 8 : level === 'card' ? 2 : 1 },
      default: {},
    }),
  };
}

/** Subtle restrained neon glow for focused controls, badges, and key indicators. */
export function getNeonGlow(color: string, radius = 12): ViewStyle {
  return {
    boxShadow: [
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: radius,
        color,
      },
    ],
  };
}

/** @deprecated Use useMoneyTheme() inside components for dark-mode support. Static light palette kept for module-level usage. */
export const MoneyTheme = LightMoneyTheme;

export function getMoneyTheme(
  scheme: 'light' | 'dark' | 'unspecified' | null | undefined,
): MoneyThemeColors {
  return scheme === 'light' ? LightMoneyTheme : DarkMoneyTheme;
}

export function useMoneyTheme(): MoneyThemeColors {
  const systemScheme = useColorScheme();
  const [preference] = useThemePreference();
  const resolved = preference === 'system' ? systemScheme : preference;
  return resolved === 'light' ? LightMoneyTheme : DarkMoneyTheme;
}
