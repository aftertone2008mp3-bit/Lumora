import { apiCache } from './cache.ts';
import type { MalResolution } from '../src/types.ts';

const ANILIST_ORIGIN = 'https://graphql.anilist.co';
const JIKAN_ORIGIN = 'https://api.jikan.moe/v4';
const TTL_HIT = 24 * 60 * 60 * 1000;
const TTL_MISS = 60 * 60 * 1000;

interface NormalizedCandidate {
  malId: number;
  displayTitle: string;
  titles: string[];
  year: number | null;
  episodes: number | null;
  format: string | null;
  source: 'anilist-mal' | 'jikan-v4';
}

function normalizeTitle(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf]+/g, ' ')
    .trim();
}

function tokenOverlapScore(a: string, b: string): number {
  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let matches = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) matches += 1;
  }
  const union = new Set([...tokensA, ...tokensB]).size;
  return matches / union;
}

function scoreCandidate(
  candidate: NormalizedCandidate,
  searchTitle: string,
  originalTitle: string | undefined,
  releaseYear: number | null
): number {
  const targetNorm = normalizeTitle(searchTitle);
  const originalNorm = originalTitle ? normalizeTitle(originalTitle) : '';
  const candTitles = candidate.titles.map(normalizeTitle).filter(Boolean);

  let bestTitleScore = 0;
  for (const cand of candTitles) {
    if (cand === targetNorm || (originalNorm && cand === originalNorm)) {
      bestTitleScore = 1;
      break;
    }
    // Check substring prefix match for subtitles like "Frieren" vs "Frieren Beyond Journeys End"
    const overlap = Math.max(
      tokenOverlapScore(targetNorm, cand),
      originalNorm ? tokenOverlapScore(originalNorm, cand) : 0
    );
    if (overlap > bestTitleScore) bestTitleScore = overlap;
  }

  let yearScore = 0;
  if (releaseYear && candidate.year) {
    const diff = Math.abs(releaseYear - candidate.year);
    if (diff === 0) yearScore = 0.25;
    else if (diff === 1) yearScore = 0.1;
    else if (diff >= 3) yearScore = -0.22;
  }

  const formatBoost =
    candidate.format === 'TV' || candidate.format === 'ONA' || candidate.format === 'TV_SHORT' ? 0.05 : 0;

  return bestTitleScore + yearScore + formatBoost;
}

interface AniListMedia {
  idMal?: number | null;
  title?: { romaji?: string | null; english?: string | null; native?: string | null };
  synonyms?: string[];
  seasonYear?: number | null;
  startDate?: { year?: number | null };
  episodes?: number | null;
  format?: string | null;
}

async function queryAniList(query: string): Promise<NormalizedCandidate[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(ANILIST_ORIGIN, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        query: `query ($search: String) {
          Page(perPage: 10) {
            media(search: $search, type: ANIME, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
              idMal
              title { romaji english native }
              synonyms
              seasonYear
              startDate { year }
              episodes
              format
            }
          }
        }`,
        variables: { search: query.slice(0, 100) },
      }),
      redirect: 'error',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`AniList returned status ${response.status}`);
    }

    const json = (await response.json()) as { data?: { Page?: { media?: AniListMedia[] } } };
    const media = json.data?.Page?.media || [];

    return media
      .filter((item): item is AniListMedia & { idMal: number } => typeof item.idMal === 'number' && item.idMal > 0)
      .map((item) => {
        const titles = [
          item.title?.english || '',
          item.title?.romaji || '',
          item.title?.native || '',
          ...(item.synonyms || []),
        ].filter(Boolean);
        return {
          malId: item.idMal,
          displayTitle: item.title?.english || item.title?.romaji || item.title?.native || 'Untitled',
          titles,
          year: item.seasonYear ?? item.startDate?.year ?? null,
          episodes: typeof item.episodes === 'number' ? item.episodes : null,
          format: item.format ?? null,
          source: 'anilist-mal' as const,
        };
      });
  } finally {
    clearTimeout(timeout);
  }
}

interface JikanAnimeResult {
  mal_id: number;
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  titles?: Array<{ type?: string; title?: string }>;
  year?: number | null;
  aired?: { from?: string | null };
  episodes?: number | null;
  type?: string | null;
}

async function queryJikan(query: string): Promise<NormalizedCandidate[]> {
  const url = new URL(`${JIKAN_ORIGIN}/anime`);
  url.searchParams.set('q', query.slice(0, 100));
  url.searchParams.set('limit', '8');
  url.searchParams.set('sfw', 'true');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Jikan returned status ${response.status}`);
    }
    const json = (await response.json()) as { data?: JikanAnimeResult[] };
    const items = Array.isArray(json.data) ? json.data : [];

    return items
      .filter((item) => typeof item.mal_id === 'number' && item.mal_id > 0)
      .map((item) => {
        const year =
          typeof item.year === 'number'
            ? item.year
            : item.aired?.from
              ? Number(item.aired.from.slice(0, 4))
              : null;
        return {
          malId: item.mal_id,
          displayTitle: item.title_english || item.title,
          titles: [
            item.title,
            item.title_english || '',
            item.title_japanese || '',
            ...(item.titles || []).map((t) => t.title || ''),
          ].filter(Boolean),
          year: year && Number.isFinite(year) ? year : null,
          episodes: typeof item.episodes === 'number' ? item.episodes : null,
          format: item.type ?? null,
          source: 'jikan-v4' as const,
        };
      });
  } finally {
    clearTimeout(timeout);
  }
}

export async function resolveMalId(options: {
  tmdbId: number;
  title: string;
  originalTitle?: string;
  year?: string;
}): Promise<MalResolution> {
  const cleanTitle = options.title.trim().slice(0, 120);
  const cleanOriginal = options.originalTitle?.trim().slice(0, 120) || undefined;
  const parsedYear = options.year && /^\d{4}$/.test(options.year) ? Number(options.year) : null;

  if (!cleanTitle) {
    return {
      status: 'unmatched',
      malId: null,
      matchedTitle: null,
      matchedYear: null,
      confidence: 0,
      episodes: null,
      source: 'anilist-mal',
      message: 'Anime title is required to resolve a MyAnimeList identifier.',
    };
  }

  const cacheKey = `mal:${options.tmdbId}:${normalizeTitle(cleanTitle)}:${parsedYear ?? 'any'}`;
  const cached = apiCache.get<MalResolution>(cacheKey);
  if (cached) return cached;

  let candidates: NormalizedCandidate[] = [];
  let activeSource: 'anilist-mal' | 'jikan-v4' = 'anilist-mal';
  let hadProviderReachability = false;

  // Primary: AniList GraphQL (returns authoritative idMal fast and reliably)
  try {
    candidates = await queryAniList(cleanTitle);
    hadProviderReachability = true;
    if (candidates.length === 0 && cleanOriginal && cleanOriginal !== cleanTitle) {
      candidates = await queryAniList(cleanOriginal);
    }
  } catch {
    // Fallback to Jikan v4 if AniList is unavailable
    try {
      activeSource = 'jikan-v4';
      candidates = await queryJikan(cleanTitle);
      hadProviderReachability = true;
      if (candidates.length === 0 && cleanOriginal && cleanOriginal !== cleanTitle) {
        candidates = await queryJikan(cleanOriginal);
      }
    } catch {
      hadProviderReachability = false;
    }
  }

  if (!hadProviderReachability) {
    return {
      status: 'unavailable',
      malId: null,
      matchedTitle: null,
      matchedYear: null,
      confidence: 0,
      episodes: null,
      source: activeSource,
      message: 'The MyAnimeList lookup services are temporarily unavailable. Please try again shortly.',
    };
  }

  let best: { item: NormalizedCandidate; score: number } | null = null;
  for (const candidate of candidates) {
    const score = scoreCandidate(candidate, cleanTitle, cleanOriginal, parsedYear);
    if (!best || score > best.score) {
      best = { item: candidate, score };
    }
  }

  if (best && best.score >= 0.72) {
    const resolved: MalResolution = {
      status: 'resolved',
      malId: best.item.malId,
      matchedTitle: best.item.displayTitle,
      matchedYear: best.item.year,
      confidence: Number(Math.min(1, best.score).toFixed(2)),
      episodes: best.item.episodes,
      source: best.item.source,
      message: 'Verified MyAnimeList identifier resolved.',
    };
    apiCache.set(cacheKey, resolved, TTL_HIT);
    return resolved;
  }

  const unmatched: MalResolution = {
    status: 'unmatched',
    malId: null,
    matchedTitle: null,
    matchedYear: null,
    confidence: best ? Number(Math.max(0, best.score).toFixed(2)) : 0,
    episodes: null,
    source: activeSource,
    message:
      'A verified MyAnimeList identifier could not be matched with high confidence for this title. Playback is paused to prevent loading the wrong series.',
  };
  apiCache.set(cacheKey, unmatched, TTL_MISS);
  return unmatched;
}
