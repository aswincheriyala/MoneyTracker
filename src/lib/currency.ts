export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'INR'
  | 'AED'
  | 'SGD'
  | 'CAD'
  | 'AUD'
  | 'JPY'
  | 'CHF'
  | 'SAR'
  | 'MYR'
  | 'PHP'
  | 'BRL'
  | 'ZAR'
  | 'NGN';

export interface CurrencyOption {
  code: CurrencyCode;
  symbol: string;
  name: string;
  locale: string;
  presets: number[];
  spacedSymbol?: boolean;
}

export const CURRENCY_OPTIONS: CurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', presets: [10, 50, 100, 500] },
  { code: 'EUR', symbol: '€', name: 'Euro', locale: 'en-IE', presets: [10, 50, 100, 500] },
  { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', presets: [10, 50, 100, 500] },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', presets: [100, 500, 1000, 5000] },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', presets: [50, 100, 500, 1000], spacedSymbol: true },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', presets: [10, 50, 100, 500] },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA', presets: [10, 50, 100, 500] },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', presets: [10, 50, 100, 500] },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', presets: [500, 1000, 5000, 10000] },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'en-CH', presets: [10, 50, 100, 500], spacedSymbol: true },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', locale: 'en-SA', presets: [50, 100, 500, 1000], spacedSymbol: true },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', locale: 'en-MY', presets: [10, 50, 100, 500], spacedSymbol: true },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', locale: 'en-PH', presets: [100, 500, 1000, 5000] },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', locale: 'en-US', presets: [20, 50, 100, 500], spacedSymbol: true },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', locale: 'en-ZA', presets: [50, 100, 500, 1000], spacedSymbol: true },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', locale: 'en-NG', presets: [1000, 5000, 10000, 50000] },
];

export const QUICK_CURRENCY_CODES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR'];
export const DEFAULT_CURRENCY_CODE: CurrencyCode = 'USD';

const CURRENCY_MAP = new Map<CurrencyCode, CurrencyOption>(
  CURRENCY_OPTIONS.map((option) => [option.code, option]),
);

let currentCurrency: CurrencyCode = DEFAULT_CURRENCY_CODE;
const listeners = new Set<() => void>();

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && CURRENCY_MAP.has(value as CurrencyCode);
}

export function setCurrentCurrency(code: CurrencyCode): void {
  if (currentCurrency === code) return;
  currentCurrency = code;
  listeners.forEach((listener) => listener());
}

export function subscribeCurrency(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCurrencyPreference(): CurrencyCode {
  return currentCurrency;
}

export function getCurrencyOption(code: CurrencyCode = currentCurrency): CurrencyOption {
  return CURRENCY_MAP.get(code) ?? CURRENCY_OPTIONS[0];
}
