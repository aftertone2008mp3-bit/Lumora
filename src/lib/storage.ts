import type { AnimeAudioMode, MediaKind, MediaSummary, RecentlyViewedEntry, UserPreferences } from '../types.ts';

const WATCHLIST_KEY = 'lumora.v1.watchlist';
const RECENT_KEY = 'lumora.v1.recent';
const PREFS_KEY = 'lumora.v1.preferences';

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultAudio: 'sub',
  imageQuality: 'standard',
  reducedMotion: false,
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully ignore storage quota or private-mode restrictions
  }
}

export function makeMediaKey(kind: MediaKind, tmdbId: number): string {
  return `${kind}:${tmdbId}`;
}

export function loadWatchlist(): MediaSummary[] {
  const list = safeRead<MediaSummary[]>(WATCHLIST_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveWatchlist(list: MediaSummary[]): void {
  safeWrite(WATCHLIST_KEY, list.slice(0, 200));
}

export function toggleWatchlistItem(current: MediaSummary[], item: MediaSummary): { list: MediaSummary[]; added: boolean } {
  const targetKey = makeMediaKey(item.kind, item.tmdbId);
  const exists = current.some((entry) => makeMediaKey(entry.kind, entry.tmdbId) === targetKey);
  if (exists) {
    const next = current.filter((entry) => makeMediaKey(entry.kind, entry.tmdbId) !== targetKey);
    saveWatchlist(next);
    return { list: next, added: false };
  }
  const next = [item, ...current];
  saveWatchlist(next);
  return { list: next, added: true };
}

export function loadRecentlyViewed(): RecentlyViewedEntry[] {
  const entries = safeRead<RecentlyViewedEntry[]>(RECENT_KEY, []);
  return Array.isArray(entries) ? entries : [];
}

export function recordRecentlyViewed(
  current: RecentlyViewedEntry[],
  item: {
    tmdbId: number;
    malId: number | null;
    kind: MediaKind;
    title: string;
    posterUrl: string | null;
    backdropUrl: string | null;
    releaseYear: string;
    rating: number | null;
    seasonNumber?: number;
    episodeNumber?: number;
    audioMode?: AnimeAudioMode;
  }
): RecentlyViewedEntry[] {
  const key = makeMediaKey(item.kind, item.tmdbId);
  const entry: RecentlyViewedEntry = {
    key,
    ...item,
    viewedAt: Date.now(),
  };
  const next = [entry, ...current.filter((e) => e.key !== key)].slice(0, 24);
  safeWrite(RECENT_KEY, next);
  return next;
}

export function removeRecentlyViewed(current: RecentlyViewedEntry[], key: string): RecentlyViewedEntry[] {
  const next = current.filter((e) => e.key !== key);
  safeWrite(RECENT_KEY, next);
  return next;
}

export function clearRecentlyViewed(): void {
  safeWrite(RECENT_KEY, []);
}

export function loadPreferences(): UserPreferences {
  const stored = safeRead<Partial<UserPreferences>>(PREFS_KEY, {});
  return {
    defaultAudio: stored.defaultAudio === 'dub' ? 'dub' : 'sub',
    imageQuality: stored.imageQuality === 'saver' ? 'saver' : 'standard',
    reducedMotion: Boolean(stored.reducedMotion),
  };
}

export function savePreferences(prefs: UserPreferences): void {
  safeWrite(PREFS_KEY, prefs);
}

export function clearAllLocalData(): void {
  try {
    window.localStorage.removeItem(WATCHLIST_KEY);
    window.localStorage.removeItem(RECENT_KEY);
    window.localStorage.removeItem(PREFS_KEY);
  } catch {
    // Ignore restricted storage environments
  }
}

export function exportLocalData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      watchlist: loadWatchlist(),
      recentlyViewed: loadRecentlyViewed(),
      preferences: loadPreferences(),
    },
    null,
    2
  );
}

/**
 * Optionally down-step TMDB poster resolution in Data Saver mode for mid-range Android devices.
 */
export function optimizeImageUrl(url: string | null | undefined, quality: 'standard' | 'saver'): string | null {
  if (!url) return null;
  if (quality !== 'saver') return url;
  if (!url.startsWith('https://image.tmdb.org/t/p/')) return url;
  return url
    .replace('/t/p/w1280/', '/t/p/w780/')
    .replace('/t/p/w500/', '/t/p/w342/')
    .replace('/t/p/original/', '/t/p/w780/');
}
