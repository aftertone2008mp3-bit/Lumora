import type {
  EpisodeItem,
  GenreItem,
  HomePayload,
  MalResolution,
  MediaDetail,
  MediaKind,
  MediaSummary,
  PagedResponse,
  ServerStatus,
} from '../types.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'same-origin',
    signal,
  });

  if (!response.ok) {
    let message = 'Unable to load requested data.';
    let code: string | undefined;
    try {
      const body = (await response.json()) as { message?: string; error?: string; code?: string };
      message = body.message || body.error || message;
      code = body.code;
    } catch {
      // Keep safe generic fallback
    }
    throw new ApiError(message, response.status, code);
  }

  return (await response.json()) as T;
}

export function fetchServerStatus(signal?: AbortSignal): Promise<ServerStatus> {
  return fetchJson<ServerStatus>('/api/status', signal);
}

export function fetchHome(signal?: AbortSignal): Promise<HomePayload> {
  return fetchJson<HomePayload>('/api/home', signal);
}

export function fetchGenres(mediaType: 'movie' | 'tv', signal?: AbortSignal): Promise<{ genres: GenreItem[] }> {
  return fetchJson<{ genres: GenreItem[] }>(`/api/genres/${mediaType}`, signal);
}

export function fetchCatalog(
  params: {
    kind: 'movies' | 'series' | 'anime';
    category: string;
    genre?: string;
    sort?: string;
    page?: number;
  },
  signal?: AbortSignal
): Promise<PagedResponse<MediaSummary>> {
  const qs = new URLSearchParams();
  qs.set('category', params.category);
  if (params.genre) qs.set('genre', params.genre);
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  return fetchJson<PagedResponse<MediaSummary>>(`/api/catalog/${params.kind}?${qs.toString()}`, signal);
}

export function fetchDiscover(
  params: {
    type: MediaKind;
    genre?: string;
    sort?: string;
    year?: string;
    minRating?: number;
    page?: number;
  },
  signal?: AbortSignal
): Promise<PagedResponse<MediaSummary>> {
  const qs = new URLSearchParams();
  qs.set('type', params.type);
  if (params.genre) qs.set('genre', params.genre);
  if (params.sort) qs.set('sort', params.sort);
  if (params.year) qs.set('year', params.year);
  if (params.minRating && params.minRating > 0) qs.set('minRating', String(params.minRating));
  if (params.page) qs.set('page', String(params.page));
  return fetchJson<PagedResponse<MediaSummary>>(`/api/discover?${qs.toString()}`, signal);
}

export function fetchSearch(
  params: { query: string; type: 'all' | MediaKind; genre?: string; page?: number },
  signal?: AbortSignal
): Promise<PagedResponse<MediaSummary>> {
  const qs = new URLSearchParams();
  qs.set('q', params.query);
  qs.set('type', params.type);
  if (params.genre) qs.set('genre', params.genre);
  if (params.page) qs.set('page', String(params.page));
  return fetchJson<PagedResponse<MediaSummary>>(`/api/search?${qs.toString()}`, signal);
}

export function fetchTitleDetail(kind: MediaKind, tmdbId: number, signal?: AbortSignal): Promise<MediaDetail> {
  return fetchJson<MediaDetail>(`/api/title/${kind}/${tmdbId}`, signal);
}

export function fetchSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number,
  signal?: AbortSignal
): Promise<{ episodes: EpisodeItem[] }> {
  return fetchJson<{ episodes: EpisodeItem[] }>(`/api/tv/${tmdbId}/season/${seasonNumber}`, signal);
}

export function fetchResolveMal(
  params: { tmdbId: number; title: string; originalTitle?: string; year?: string },
  signal?: AbortSignal
): Promise<MalResolution> {
  const qs = new URLSearchParams();
  qs.set('tmdbId', String(params.tmdbId));
  qs.set('title', params.title);
  if (params.originalTitle) qs.set('originalTitle', params.originalTitle);
  if (params.year) qs.set('year', params.year);
  return fetchJson<MalResolution>(`/api/anime/resolve-mal?${qs.toString()}`, signal);
}
