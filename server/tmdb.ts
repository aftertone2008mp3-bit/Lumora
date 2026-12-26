import { apiCache } from './cache.ts';
import type {
  CastMember,
  CrewMember,
  EpisodeItem,
  GenreItem,
  HomePayload,
  MediaDetail,
  MediaKind,
  MediaSummary,
  PagedResponse,
  SeasonSummary,
} from '../src/types.ts';

const TMDB_ORIGIN = 'https://api.themoviedb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';
const ALLOWED_TMDB_PATH = /^\/(trending|movie|tv|discover|search|genre)\/[A-Za-z0-9/_-]+$/;

const TTL_HOME = 10 * 60 * 1000;
const TTL_LIST = 15 * 60 * 1000;
const TTL_DETAIL = 30 * 60 * 1000;
const TTL_GENRES = 6 * 60 * 60 * 1000;

export class TmdbNotConfiguredError extends Error {
  readonly code = 'TMDB_NOT_CONFIGURED';
  constructor() {
    super('Metadata service is not configured on the server.');
    this.name = 'TmdbNotConfiguredError';
  }
}

export class TmdbUpstreamError extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = 'TmdbUpstreamError';
    this.status = status;
  }
}

function getApiKey(): string {
  const key = (process.env.TMDB_API_KEY || '').trim();
  if (!key) {
    throw new TmdbNotConfiguredError();
  }
  return key;
}

export function isTmdbConfigured(): boolean {
  return Boolean((process.env.TMDB_API_KEY || '').trim());
}

function imgUrl(
  path: string | null | undefined,
  size: 'w342' | 'w500' | 'w780' | 'w1280' | 'original' | 'w185'
): string | null {
  if (!path || typeof path !== 'string' || !/^\/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(path)) {
    return null;
  }
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
}

async function tmdbFetch<T>(
  pathname: string,
  params: Record<string, string | number | undefined> = {},
  ttlMs = TTL_LIST
): Promise<T> {
  const apiKey = getApiKey();

  // Strict allowlist prevents arbitrary path traversal or endpoint forwarding
  if (!ALLOWED_TMDB_PATH.test(pathname) || pathname.includes('..')) {
    throw new TmdbUpstreamError('Invalid metadata path.', 400);
  }

  const url = new URL(`${TMDB_ORIGIN}${pathname}`);
  if (url.origin !== 'https://api.themoviedb.org') {
    throw new TmdbUpstreamError('Disallowed upstream host.', 400);
  }

  const isJwtToken = apiKey.startsWith('eyJ') || apiKey.length > 60;
  if (!isJwtToken) {
    url.searchParams.set('api_key', apiKey);
  }
  url.searchParams.set('language', 'en-US');

  for (const [key, value] of Object.entries(params)) {
    if (key === 'api_key' || value === undefined || value === '') continue;
    url.searchParams.set(key, String(value));
  }

  // Cache key never contains credentials
  const cacheUrl = new URL(url.toString());
  cacheUrl.searchParams.delete('api_key');
  const cacheKey = `tmdb:${cacheUrl.pathname}?${cacheUrl.searchParams.toString()}`;

  const cached = apiCache.get<T>(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (isJwtToken) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);

  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      headers,
      redirect: 'error',
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new TmdbUpstreamError('Metadata authentication failed on the server.', 502);
      }
      if (response.status === 404) {
        throw new TmdbUpstreamError('Title not found.', 404);
      }
      if (response.status === 429) {
        throw new TmdbUpstreamError('Metadata provider is temporarily busy. Please try again shortly.', 503);
      }
      throw new TmdbUpstreamError('Upstream metadata request failed.', 502);
    }

    const data = (await response.json()) as T;
    apiCache.set(cacheKey, data, ttlMs);
    return data;
  } catch (err) {
    if (err instanceof TmdbUpstreamError || err instanceof TmdbNotConfiguredError) {
      throw err;
    }
    throw new TmdbUpstreamError('Unable to reach metadata service.', 502);
  } finally {
    clearTimeout(timeout);
  }
}

interface RawTmdbItem {
  id: number;
  media_type?: string;
  title?: string;
  original_title?: string;
  name?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  original_language?: string;
  popularity?: number;
  origin_country?: string[];
}

interface RawTmdbPaged {
  page: number;
  total_pages: number;
  total_results: number;
  results: RawTmdbItem[];
}

interface RawVideosResponse {
  results?: Array<{ key: string; site: string; type: string; official?: boolean }>;
}

function pickYouTubeTrailerKey(videos?: RawVideosResponse): string | null {
  const list = videos?.results || [];
  const valid = list.filter(
    (v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser') && /^[A-Za-z0-9_-]{6,20}$/.test(v.key)
  );
  const preferred =
    valid.find((v) => v.type === 'Trailer' && v.official) ||
    valid.find((v) => v.type === 'Trailer') ||
    valid[0];
  return preferred?.key ?? null;
}

function detectAnime(item: RawTmdbItem, fallbackKind?: MediaKind): MediaKind {
  if (fallbackKind === 'anime') return 'anime';
  const genres = item.genre_ids || [];
  const isAnimation = genres.includes(16);
  const isJapanese =
    item.original_language === 'ja' || (Array.isArray(item.origin_country) && item.origin_country.includes('JP'));
  if (isAnimation && isJapanese && (item.media_type === 'tv' || fallbackKind === 'tv' || !item.title)) {
    return 'anime';
  }
  if (fallbackKind) return fallbackKind;
  if (item.media_type === 'tv' || (!item.title && Boolean(item.name))) {
    return 'tv';
  }
  return 'movie';
}

function normalizeSummary(raw: RawTmdbItem, forcedKind?: MediaKind): MediaSummary {
  const kind = forcedKind ?? detectAnime(raw);
  const title = raw.title || raw.name || 'Untitled';
  const originalTitle = raw.original_title || raw.original_name || undefined;
  const releaseDate = raw.release_date || raw.first_air_date || '';
  const releaseYear = releaseDate ? releaseDate.slice(0, 4) : '';
  const rating =
    typeof raw.vote_average === 'number' && raw.vote_average > 0 && (raw.vote_count ?? 0) > 0
      ? Number(raw.vote_average.toFixed(1))
      : null;

  return {
    tmdbId: raw.id,
    malId: null,
    kind,
    title,
    originalTitle: originalTitle !== title ? originalTitle : undefined,
    overview: raw.overview || '',
    posterPath: raw.poster_path ?? null,
    backdropPath: raw.backdrop_path ?? null,
    posterUrl: imgUrl(raw.poster_path, 'w500'),
    backdropUrl: imgUrl(raw.backdrop_path, 'w1280'),
    releaseDate,
    releaseYear,
    rating,
    voteCount: raw.vote_count ?? 0,
    genreIds: Array.isArray(raw.genre_ids) ? raw.genre_ids : [],
    originalLanguage: raw.original_language,
    popularity: raw.popularity,
  };
}

function normalizePaged(raw: RawTmdbPaged, forcedKind?: MediaKind): PagedResponse<MediaSummary> {
  return {
    page: raw.page || 1,
    totalPages: Math.min(raw.total_pages || 1, 500),
    totalResults: raw.total_results || 0,
    results: (raw.results || [])
      .filter((item) => item && typeof item.id === 'number' && item.media_type !== 'person')
      .map((item) => normalizeSummary(item, forcedKind)),
  };
}

export async function getGenres(mediaType: 'movie' | 'tv'): Promise<GenreItem[]> {
  const data = await tmdbFetch<{ genres: GenreItem[] }>(`/genre/${mediaType}/list`, {}, TTL_GENRES);
  return data.genres || [];
}

export async function getHomePayload(): Promise<HomePayload> {
  if (!isTmdbConfigured()) {
    return {
      configured: false,
      featured: null,
      trending: [],
      popularMovies: [],
      popularSeries: [],
      popularAnime: [],
      topRated: [],
      hiddenGems: [],
      recentlyAdded: [],
    };
  }

  const cacheKey = 'lumora:home:v2';
  const cached = apiCache.get<HomePayload>(cacheKey);
  if (cached) return cached;

  const [
    trendingMoviesRaw,
    popularMoviesRaw,
    popularSeriesRaw,
    popularAnimeRaw,
    topRatedMoviesRaw,
    hiddenGemsRaw,
    nowPlayingRaw,
  ] = await Promise.all([
    tmdbFetch<RawTmdbPaged>('/trending/movie/week', { page: 1 }, TTL_HOME),
    tmdbFetch<RawTmdbPaged>('/movie/popular', { page: 1 }, TTL_HOME),
    tmdbFetch<RawTmdbPaged>('/tv/popular', { page: 1 }, TTL_HOME),
    tmdbFetch<RawTmdbPaged>(
      '/discover/tv',
      {
        with_genres: '16',
        with_original_language: 'ja',
        sort_by: 'popularity.desc',
        'vote_count.gte': 120,
        page: 1,
      },
      TTL_HOME
    ),
    tmdbFetch<RawTmdbPaged>('/movie/top_rated', { page: 1 }, TTL_HOME),
    tmdbFetch<RawTmdbPaged>(
      '/discover/movie',
      {
        sort_by: 'vote_average.desc',
        'vote_average.gte': 7.5,
        'vote_count.gte': 250,
        'vote_count.lte': 2800,
        include_adult: 'false',
        page: 1,
      },
      TTL_HOME
    ),
    tmdbFetch<RawTmdbPaged>('/movie/now_playing', { page: 1 }, TTL_HOME),
  ]);

  const trending = normalizePaged(trendingMoviesRaw, 'movie').results;
  const popularMovies = normalizePaged(popularMoviesRaw, 'movie').results;
  const popularSeries = normalizePaged(popularSeriesRaw, 'tv').results;
  const popularAnime = normalizePaged(popularAnimeRaw, 'anime').results;
  const topRated = normalizePaged(topRatedMoviesRaw, 'movie').results;
  const hiddenGems = normalizePaged(hiddenGemsRaw, 'movie').results;
  const recentlyAdded = normalizePaged(nowPlayingRaw, 'movie').results;

  const heroCandidate =
    trending.find((item) => Boolean(item.backdropUrl) && item.overview.length > 60) ||
    popularSeries.find((item) => Boolean(item.backdropUrl) && item.overview.length > 60) ||
    popularMovies.find((item) => Boolean(item.backdropUrl)) ||
    null;

  let featured: MediaSummary | null = heroCandidate;
  if (heroCandidate) {
    try {
      const videoEndpoint = heroCandidate.kind === 'movie' ? 'movie' : 'tv';
      const videos = await tmdbFetch<RawVideosResponse>(
        `/${videoEndpoint}/${heroCandidate.tmdbId}/videos`,
        {},
        TTL_DETAIL
      );
      featured = {
        ...heroCandidate,
        trailerKey: pickYouTubeTrailerKey(videos),
      };
    } catch {
      featured = heroCandidate;
    }
  }

  const payload: HomePayload = {
    configured: true,
    featured,
    trending,
    popularMovies,
    popularSeries,
    popularAnime,
    topRated,
    hiddenGems,
    recentlyAdded,
  };

  apiCache.set(cacheKey, payload, TTL_HOME);
  return payload;
}

export interface CatalogQuery {
  kind: 'movies' | 'series' | 'anime';
  category?: string;
  genre?: string;
  sort?: string;
  page?: number;
}

function mapSort(sort: string | undefined, mediaType: 'movie' | 'tv'): string {
  switch (sort) {
    case 'rating':
      return 'vote_average.desc';
    case 'newest':
      return mediaType === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc';
    case 'title':
      return mediaType === 'movie' ? 'title.asc' : 'name.asc';
    case 'popularity':
    default:
      return 'popularity.desc';
  }
}

export async function getCatalog(query: CatalogQuery): Promise<PagedResponse<MediaSummary>> {
  const page = Math.max(1, Math.min(500, query.page || 1));
  const genre = query.genre && /^\d{1,5}(,\d{1,5}){0,5}$/.test(query.genre) ? query.genre : undefined;
  const category = query.category || 'popular';
  const hasCustomFilter = Boolean(genre) || (query.sort && query.sort !== 'popularity');

  if (query.kind === 'movies') {
    if (!hasCustomFilter && category === 'trending') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/trending/movie/week', { page }), 'movie');
    }
    if (!hasCustomFilter && category === 'top_rated') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/movie/top_rated', { page }), 'movie');
    }
    if (!hasCustomFilter && category === 'upcoming') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/movie/upcoming', { page }), 'movie');
    }
    if (!hasCustomFilter && category === 'popular') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/movie/popular', { page }), 'movie');
    }

    const params: Record<string, string | number | undefined> = {
      include_adult: 'false',
      with_genres: genre,
      sort_by: category === 'top_rated' ? 'vote_average.desc' : mapSort(query.sort, 'movie'),
      'vote_count.gte': category === 'top_rated' || query.sort === 'rating' ? 300 : undefined,
      page,
    };
    if (category === 'upcoming') {
      params['primary_release_date.gte'] = new Date().toISOString().slice(0, 10);
      params.sort_by = query.sort ? mapSort(query.sort, 'movie') : 'primary_release_date.asc';
    }
    return normalizePaged(await tmdbFetch<RawTmdbPaged>('/discover/movie', params), 'movie');
  }

  if (query.kind === 'series') {
    if (!hasCustomFilter && category === 'trending') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/trending/tv/week', { page }), 'tv');
    }
    if (!hasCustomFilter && category === 'top_rated') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/tv/top_rated', { page }), 'tv');
    }
    if (!hasCustomFilter && category === 'airing') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/tv/on_the_air', { page }), 'tv');
    }
    if (!hasCustomFilter && category === 'popular') {
      return normalizePaged(await tmdbFetch<RawTmdbPaged>('/tv/popular', { page }), 'tv');
    }

    const params: Record<string, string | number | undefined> = {
      include_adult: 'false',
      with_genres: genre,
      sort_by: category === 'top_rated' ? 'vote_average.desc' : mapSort(query.sort, 'tv'),
      'vote_count.gte': category === 'top_rated' || query.sort === 'rating' ? 150 : undefined,
      page,
    };
    if (category === 'airing') {
      const now = new Date();
      const soon = new Date(now.getTime() + 14 * 86_400_000);
      params['air_date.gte'] = now.toISOString().slice(0, 10);
      params['air_date.lte'] = soon.toISOString().slice(0, 10);
    }
    return normalizePaged(await tmdbFetch<RawTmdbPaged>('/discover/tv', params), 'tv');
  }

  const baseGenres = genre ? Array.from(new Set(['16', ...genre.split(',')])).join(',') : '16';
  const params: Record<string, string | number | undefined> = {
    include_adult: 'false',
    with_genres: baseGenres,
    with_original_language: 'ja',
    sort_by: mapSort(query.sort, 'tv'),
    page,
  };

  if (category === 'top_rated') {
    params.sort_by = 'vote_average.desc';
    params['vote_count.gte'] = 180;
  } else if (category === 'seasonal') {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getTime() - 95 * 86_400_000);
    params['first_air_date.gte'] = threeMonthsAgo.toISOString().slice(0, 10);
    params['first_air_date.lte'] = now.toISOString().slice(0, 10);
    params.sort_by = query.sort ? mapSort(query.sort, 'tv') : 'popularity.desc';
  } else if (category === 'trending') {
    const now = new Date();
    const oneYearAgo = new Date(now.getTime() - 365 * 86_400_000);
    params['air_date.gte'] = oneYearAgo.toISOString().slice(0, 10);
    params.sort_by = query.sort ? mapSort(query.sort, 'tv') : 'popularity.desc';
  } else {
    params['vote_count.gte'] = 80;
  }

  return normalizePaged(await tmdbFetch<RawTmdbPaged>('/discover/tv', params), 'anime');
}

export async function discoverMedia(options: {
  type: MediaKind;
  genre?: string;
  sort?: string;
  year?: string;
  minRating?: number;
  page?: number;
}): Promise<PagedResponse<MediaSummary>> {
  const page = Math.max(1, Math.min(500, options.page || 1));
  const cleanYear = options.year && /^\d{4}$/.test(options.year) ? options.year : undefined;
  const cleanGenre = options.genre && /^\d{1,5}(,\d{1,5}){0,5}$/.test(options.genre) ? options.genre : undefined;

  if (options.type === 'movie') {
    return normalizePaged(
      await tmdbFetch<RawTmdbPaged>('/discover/movie', {
        include_adult: 'false',
        with_genres: cleanGenre,
        sort_by: mapSort(options.sort, 'movie'),
        primary_release_year: cleanYear,
        'vote_average.gte': options.minRating && options.minRating > 0 ? options.minRating : undefined,
        'vote_count.gte': options.sort === 'rating' || (options.minRating ?? 0) > 0 ? 150 : 20,
        page,
      }),
      'movie'
    );
  }

  const withGenres =
    options.type === 'anime'
      ? cleanGenre
        ? Array.from(new Set(['16', ...cleanGenre.split(',')])).join(',')
        : '16'
      : cleanGenre;

  return normalizePaged(
    await tmdbFetch<RawTmdbPaged>('/discover/tv', {
      include_adult: 'false',
      with_genres: withGenres,
      with_original_language: options.type === 'anime' ? 'ja' : undefined,
      sort_by: mapSort(options.sort, 'tv'),
      first_air_date_year: cleanYear,
      'vote_average.gte': options.minRating && options.minRating > 0 ? options.minRating : undefined,
      'vote_count.gte': options.sort === 'rating' || (options.minRating ?? 0) > 0 ? 100 : 10,
      page,
    }),
    options.type
  );
}

export async function searchMedia(options: {
  query: string;
  type?: 'all' | MediaKind;
  genre?: string;
  page?: number;
}): Promise<PagedResponse<MediaSummary>> {
  const q = options.query.trim().slice(0, 120);
  const page = Math.max(1, Math.min(200, options.page || 1));
  const filterGenre = options.genre && /^\d{1,5}$/.test(options.genre) ? Number(options.genre) : null;

  if (!q) {
    return { page: 1, totalPages: 1, totalResults: 0, results: [] };
  }

  let paged: PagedResponse<MediaSummary>;
  if (options.type === 'movie') {
    paged = normalizePaged(
      await tmdbFetch<RawTmdbPaged>('/search/movie', { query: q, include_adult: 'false', page }, TTL_HOME),
      'movie'
    );
  } else if (options.type === 'tv' || options.type === 'anime') {
    paged = normalizePaged(
      await tmdbFetch<RawTmdbPaged>('/search/tv', { query: q, include_adult: 'false', page }, TTL_HOME)
    );
    if (options.type === 'anime') {
      paged.results = paged.results
        .filter((item) => item.genreIds.includes(16) && item.originalLanguage === 'ja')
        .map((item) => ({ ...item, kind: 'anime' as const }));
      paged.totalResults = paged.results.length;
    }
  } else {
    paged = normalizePaged(
      await tmdbFetch<RawTmdbPaged>('/search/multi', { query: q, include_adult: 'false', page }, TTL_HOME)
    );
  }

  if (filterGenre !== null) {
    paged.results = paged.results.filter((item) => item.genreIds.includes(filterGenre));
    paged.totalResults = paged.results.length;
  }

  return paged;
}

interface RawDetailResponse extends RawTmdbItem {
  tagline?: string;
  genres?: GenreItem[];
  runtime?: number | null;
  episode_run_time?: number[];
  status?: string;
  number_of_seasons?: number | null;
  number_of_episodes?: number | null;
  spoken_languages?: Array<{ english_name?: string; name?: string }>;
  production_countries?: Array<{ name?: string }>;
  credits?: {
    cast?: Array<{ id: number; name: string; character?: string; profile_path?: string | null }>;
    crew?: Array<{ id: number; name: string; job?: string; profile_path?: string | null }>;
  };
  created_by?: Array<{ id: number; name: string; profile_path?: string | null }>;
  seasons?: Array<{
    season_number: number;
    name: string;
    overview?: string;
    episode_count: number;
    air_date?: string | null;
    poster_path?: string | null;
  }>;
  recommendations?: RawTmdbPaged;
  similar?: RawTmdbPaged;
  videos?: RawVideosResponse;
}

export async function getMediaDetail(kind: MediaKind, tmdbId: number): Promise<MediaDetail> {
  const endpointKind = kind === 'movie' ? 'movie' : 'tv';
  const raw = await tmdbFetch<RawDetailResponse>(
    `/${endpointKind}/${tmdbId}`,
    { append_to_response: 'credits,recommendations,similar,videos' },
    TTL_DETAIL
  );

  const summary = normalizeSummary(raw, kind);
  const cast: CastMember[] = (raw.credits?.cast || []).slice(0, 14).map((person) => ({
    id: person.id,
    name: person.name,
    character: person.character || '',
    profileUrl: imgUrl(person.profile_path, 'w185'),
  }));

  let creators: CrewMember[] = [];
  if (kind === 'movie') {
    creators = (raw.credits?.crew || [])
      .filter((member) => ['Director', 'Screenplay', 'Writer', 'Director of Photography'].includes(member.job || ''))
      .slice(0, 6)
      .map((member) => ({
        id: member.id,
        name: member.name,
        job: member.job || 'Crew',
        profileUrl: imgUrl(member.profile_path, 'w185'),
      }));
  } else {
    creators = (raw.created_by || []).slice(0, 6).map((person) => ({
      id: person.id,
      name: person.name,
      job: 'Creator',
      profileUrl: imgUrl(person.profile_path, 'w185'),
    }));
  }

  const seasons: SeasonSummary[] = (raw.seasons || [])
    .filter((s) => s.season_number >= 1)
    .map((s) => ({
      seasonNumber: s.season_number,
      name: s.name || `Season ${s.season_number}`,
      overview: s.overview || '',
      episodeCount: s.episode_count || 0,
      airDate: s.air_date || null,
      posterUrl: imgUrl(s.poster_path, 'w342'),
    }));

  const trailerKey = pickYouTubeTrailerKey(raw.videos);

  const recommendations = (raw.recommendations?.results || [])
    .slice(0, 12)
    .map((item) => normalizeSummary(item, kind === 'anime' ? undefined : kind));

  const similar = (raw.similar?.results || [])
    .slice(0, 12)
    .map((item) => normalizeSummary(item, kind === 'anime' ? undefined : kind));

  return {
    ...summary,
    trailerKey,
    tagline: raw.tagline || '',
    genres: raw.genres || [],
    runtime: typeof raw.runtime === 'number' && raw.runtime > 0 ? raw.runtime : null,
    episodeRunTime:
      Array.isArray(raw.episode_run_time) && raw.episode_run_time[0] > 0 ? raw.episode_run_time[0] : null,
    status: raw.status || '',
    numberOfSeasons: typeof raw.number_of_seasons === 'number' ? raw.number_of_seasons : null,
    numberOfEpisodes: typeof raw.number_of_episodes === 'number' ? raw.number_of_episodes : null,
    spokenLanguages: (raw.spoken_languages || []).map((l) => l.english_name || l.name || '').filter(Boolean),
    productionCountries: (raw.production_countries || []).map((c) => c.name || '').filter(Boolean),
    cast,
    creators,
    seasons,
    recommendations,
    similar,
    trailerUrl: trailerKey ? `https://www.youtube.com/watch?v=${trailerKey}` : null,
  };
}

interface RawSeasonResponse {
  season_number: number;
  episodes?: Array<{
    episode_number: number;
    season_number: number;
    name?: string;
    overview?: string;
    air_date?: string | null;
    runtime?: number | null;
    still_path?: string | null;
    vote_average?: number;
  }>;
}

export async function getSeasonEpisodes(tmdbId: number, seasonNumber: number): Promise<EpisodeItem[]> {
  const raw = await tmdbFetch<RawSeasonResponse>(`/tv/${tmdbId}/season/${seasonNumber}`, {}, TTL_DETAIL);
  return (raw.episodes || []).map((ep) => ({
    episodeNumber: ep.episode_number,
    seasonNumber: ep.season_number,
    name: ep.name || `Episode ${ep.episode_number}`,
    overview: ep.overview || '',
    airDate: ep.air_date || null,
    runtime: typeof ep.runtime === 'number' && ep.runtime > 0 ? ep.runtime : null,
    stillUrl: imgUrl(ep.still_path, 'w780'),
    rating: typeof ep.vote_average === 'number' && ep.vote_average > 0 ? Number(ep.vote_average.toFixed(1)) : null,
  }));
}
