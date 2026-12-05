import Constants from 'expo-constants';
import { Platform } from 'react-native';

import {
  type AppUpdateInfo,
  evaluateReleaseUpdate,
  type ReleaseRow,
} from '@/lib/app-version';
import { supabase } from '@/lib/supabase';

/** Returns the app version declared in app.json / native config. */
export function getInstalledAppVersion(): string {
  return Constants.expoConfig?.version?.trim() || '1.0.0';
}

/**
 * Queries Supabase `app_releases` for a newer version than the running build.
 * Fails silently and returns null when offline, unconfigured, or already up to date.
 */
export async function checkForAppUpdate(): Promise<AppUpdateInfo | null> {
  if (!supabase) {
    return null;
  }

  const currentVersion = getInstalledAppVersion();
  const platform = Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'all';

  try {
    const platforms = platform === 'all' ? ['all'] : [platform, 'all'];
    const { data, error } = await supabase
      .from('app_releases')
      .select('platform, latest_version, release_title, release_notes, store_url, updated_at')
      .in('platform', platforms)
      .eq('is_active', true);

    if (error || !data) {
      return null;
    }

    return evaluateReleaseUpdate(currentVersion, data as ReleaseRow[], platform);
  } catch {
    return null;
  }
}
