export type ReleaseRow = {
  platform: string;
  latest_version: string;
  release_title?: string | null;
  release_notes?: string | null;
  store_url?: string | null;
  updated_at?: string | null;
};

export type AppUpdateInfo = {
  currentVersion: string;
  latestVersion: string;
  releaseTitle: string;
  releaseNotes: string[];
  storeUrl: string;
};

const ANDROID_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.aswin.moneytracker';

const DEFAULT_RELEASE_TITLE = 'A fresh Chit Note is ready';
const DEFAULT_RELEASE_NOTES = [
  'Smoother ledger & notes performance',
  'Reliability and sync refinements',
];

/**
 * Parses a semantic version string (e.g. "1.2.3", "v1.2.0-beta.1") into numeric segments.
 * Returns null when the input does not contain valid numeric segments.
 */
export function parseVersion(raw: string): number[] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split(/[+-]/)[0]?.trim();
  if (!cleaned) return null;

  const parts = cleaned.split('.');
  const numbers: number[] = [];
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return null;
    }
    numbers.push(Number.parseInt(part, 10));
  }

  return numbers.length > 0 ? numbers : null;
}

/**
 * Compares two version strings.
 * Returns -1 when a < b, 0 when equal, and 1 when a > b.
 */
export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  const parsedA = parseVersion(a);
  const parsedB = parseVersion(b);
  if (!parsedA || !parsedB) {
    return 0;
  }

  const maxLen = Math.max(parsedA.length, parsedB.length);
  for (let i = 0; i < maxLen; i += 1) {
    const partA = parsedA[i] ?? 0;
    const partB = parsedB[i] ?? 0;
    if (partA < partB) return -1;
    if (partA > partB) return 1;
  }

  return 0;
}

/** Returns true strictly when `latestVersion` is newer than `currentVersion`. */
export function isNewerVersionAvailable(
  currentVersion: string | null | undefined,
  latestVersion: string | null | undefined,
): boolean {
  if (!currentVersion || !latestVersion) return false;
  return compareVersions(currentVersion, latestVersion) < 0;
}

export function getDefaultStoreUrl(platform?: string): string {
  if (platform === 'ios') {
    return ANDROID_PLAY_STORE_URL;
  }
  return ANDROID_PLAY_STORE_URL;
}

/** Splits multiline release notes into clean display bullets. */
export function formatReleaseNotes(raw?: string | null): string[] {
  if (!raw) return DEFAULT_RELEASE_NOTES;
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]+\s*/, ''))
    .filter(Boolean);
  return lines.length > 0 ? lines.slice(0, 4) : DEFAULT_RELEASE_NOTES;
}

/** Picks the platform-specific release row first, falling back to `all`. */
export function selectBestReleaseRow(rows: ReleaseRow[], platform: string): ReleaseRow | null {
  if (rows.length === 0) return null;
  return (
    rows.find((row) => row.platform === platform) ??
    rows.find((row) => row.platform === 'all') ??
    null
  );
}

/** Evaluates fetched release rows against the installed app version. */
export function evaluateReleaseUpdate(
  currentVersion: string,
  rows: ReleaseRow[],
  platform: string,
): AppUpdateInfo | null {
  const target = selectBestReleaseRow(rows, platform);
  if (!target || !isNewerVersionAvailable(currentVersion, target.latest_version)) {
    return null;
  }

  return {
    currentVersion: currentVersion.trim().replace(/^v/i, ''),
    latestVersion: target.latest_version.trim().replace(/^v/i, ''),
    releaseTitle: target.release_title?.trim() || DEFAULT_RELEASE_TITLE,
    releaseNotes: formatReleaseNotes(target.release_notes),
    storeUrl: target.store_url?.trim() || getDefaultStoreUrl(platform),
  };
}
