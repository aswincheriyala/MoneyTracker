import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

import {
  CURRENCY_OPTIONS,
  CurrencyCode,
  CurrencyOption,
  DEFAULT_CURRENCY_CODE,
  getCurrencyOption,
  getCurrencyPreference,
  isCurrencyCode,
  QUICK_CURRENCY_CODES,
  setCurrentCurrency,
  subscribeCurrency,
} from '@/lib/currency';

export {
  CURRENCY_OPTIONS,
  CurrencyCode,
  CurrencyOption,
  DEFAULT_CURRENCY_CODE,
  getCurrencyOption,
  getCurrencyPreference,
  QUICK_CURRENCY_CODES,
};

const CURRENCY_PREFERENCE_KEY = 'moneytracker:currency-preference:v1';

let hasLoaded = false;

export async function loadCurrencyPreference(): Promise<CurrencyCode> {
  try {
    const stored = await AsyncStorage.getItem(CURRENCY_PREFERENCE_KEY);
    hasLoaded = true;
    if (isCurrencyCode(stored)) {
      setCurrentCurrency(stored);
    }
  } catch {
    hasLoaded = true;
  }
  return getCurrencyPreference();
}

export async function saveCurrencyPreference(code: CurrencyCode): Promise<void> {
  hasLoaded = true;
  setCurrentCurrency(code);
  try {
    await AsyncStorage.setItem(CURRENCY_PREFERENCE_KEY, code);
  } catch {
    // persistence failure is non-fatal
  }
}

export function useCurrencyPreference(): [CurrencyOption, (code: CurrencyCode) => void] {
  const code = useSyncExternalStore(
    subscribeCurrency,
    getCurrencyPreference,
    getCurrencyPreference,
  );

  useEffect(() => {
    if (!hasLoaded) {
      void loadCurrencyPreference();
    }
  }, []);

  const update = useCallback((next: CurrencyCode) => {
    void saveCurrencyPreference(next);
  }, []);

  return [getCurrencyOption(code), update];
}
