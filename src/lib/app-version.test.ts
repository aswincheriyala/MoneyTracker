import { describe, expect, it } from 'vitest';

import {
  compareVersions,
  evaluateReleaseUpdate,
  formatReleaseNotes,
  isNewerVersionAvailable,
  parseVersion,
} from './app-version';

describe('app version utilities', () => {
  it('parses and compares semantic versions accurately including multi-digit segments', () => {
    expect(parseVersion('v1.2.10')).toEqual([1, 2, 10]);
    expect(parseVersion('1.0.1-rc.1')).toEqual([1, 0, 1]);
    expect(parseVersion('invalid')).toBeNull();

    expect(compareVersions('1.0.1', '1.0.2')).toBe(-1);
    expect(compareVersions('1.0.9', '1.0.10')).toBe(-1);
    expect(compareVersions('1.1', '1.1.0')).toBe(0);
    expect(compareVersions('2.0.0', '1.9.9')).toBe(1);
  });

  it('detects when a newer release is available', () => {
    expect(isNewerVersionAvailable('1.0.1', '1.0.2')).toBe(true);
    expect(isNewerVersionAvailable('1.0.1', '1.0.1')).toBe(false);
    expect(isNewerVersionAvailable('1.2.0', '1.1.9')).toBe(false);
    expect(isNewerVersionAvailable(undefined, '1.0.2')).toBe(false);
  });

  it('prefers platform-specific rows and formats release notes cleanly', () => {
    const update = evaluateReleaseUpdate(
      '1.0.1',
      [
        {
          platform: 'all',
          latest_version: '1.0.1',
          release_title: 'Current All',
        },
        {
          platform: 'android',
          latest_version: '1.0.3',
          release_title: 'Faster Android Build',
          release_notes: '• Background colors for ledgers\n- Smaller APK size',
          store_url: 'https://play.google.com/store/apps/details?id=com.aswin.moneytracker',
        },
      ],
      'android',
    );

    expect(update).toEqual({
      currentVersion: '1.0.1',
      latestVersion: '1.0.3',
      releaseTitle: 'Faster Android Build',
      releaseNotes: ['Background colors for ledgers', 'Smaller APK size'],
      storeUrl: 'https://play.google.com/store/apps/details?id=com.aswin.moneytracker',
    });

    expect(formatReleaseNotes('')).toHaveLength(2);
  });
});
