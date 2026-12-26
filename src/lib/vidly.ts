import type { AnimeAudioMode, MediaKind } from '../types.ts';

export const VIDLY_ORIGIN = 'https://vidly.pro';

export type VidlyPlaybackResult =
  | {
      ok: true;
      url: string;
      kind: MediaKind;
      identifierType: 'tmdb' | 'mal';
      identifierValue: number;
      seasonNumber?: number;
      episodeNumber?: number;
      audioMode?: AnimeAudioMode;
    }
  | {
      ok: false;
      reason: 'INVALID_TMDB_ID' | 'MISSING_MAL_ID' | 'INVALID_EPISODE' | 'INVALID_SEASON' | 'INVALID_AUDIO';
      message: string;
    };

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/**
 * Authoritative Vidly movie playback URL pattern:
 * https://vidly.pro/movie/{tmdb_movie_id}
 */
export function buildMoviePlaybackUrl(tmdbMovieId: number | null | undefined): VidlyPlaybackResult {
  if (!isPositiveInteger(tmdbMovieId)) {
    return {
      ok: false,
      reason: 'INVALID_TMDB_ID',
      message: 'A valid TMDB movie identifier is required for playback.',
    };
  }

  return {
    ok: true,
    url: `${VIDLY_ORIGIN}/movie/${tmdbMovieId}`,
    kind: 'movie',
    identifierType: 'tmdb',
    identifierValue: tmdbMovieId,
  };
}

/**
 * Authoritative Vidly TV series playback URL pattern:
 * https://vidly.pro/tv/{tmdb_series_id}/{season_number}/{episode_number}
 */
export function buildTvPlaybackUrl(
  tmdbSeriesId: number | null | undefined,
  seasonNumber: number | null | undefined,
  episodeNumber: number | null | undefined
): VidlyPlaybackResult {
  if (!isPositiveInteger(tmdbSeriesId)) {
    return {
      ok: false,
      reason: 'INVALID_TMDB_ID',
      message: 'A valid TMDB series identifier is required for playback.',
    };
  }
  if (!isPositiveInteger(seasonNumber)) {
    return {
      ok: false,
      reason: 'INVALID_SEASON',
      message: 'Select a valid season number to begin playback.',
    };
  }
  if (!isPositiveInteger(episodeNumber)) {
    return {
      ok: false,
      reason: 'INVALID_EPISODE',
      message: 'Select a valid episode number to begin playback.',
    };
  }

  return {
    ok: true,
    url: `${VIDLY_ORIGIN}/tv/${tmdbSeriesId}/${seasonNumber}/${episodeNumber}`,
    kind: 'tv',
    identifierType: 'tmdb',
    identifierValue: tmdbSeriesId,
    seasonNumber,
    episodeNumber,
  };
}

/**
 * Authoritative Vidly anime playback URL pattern:
 * https://vidly.pro/anime/mal/{mal_id}/{episode_number}/{sub_or_dub}
 * Strictly requires a verified MyAnimeList ID — never substitutes a TMDB ID.
 */
export function buildAnimePlaybackUrl(
  malId: number | null | undefined,
  episodeNumber: number | null | undefined,
  audioMode: AnimeAudioMode
): VidlyPlaybackResult {
  if (!isPositiveInteger(malId)) {
    return {
      ok: false,
      reason: 'MISSING_MAL_ID',
      message:
        'A verified MyAnimeList identifier is unavailable for this anime title. Playback cannot start with an unverified ID.',
    };
  }
  if (!isPositiveInteger(episodeNumber)) {
    return {
      ok: false,
      reason: 'INVALID_EPISODE',
      message: 'Select a valid episode number to begin playback.',
    };
  }
  if (audioMode !== 'sub' && audioMode !== 'dub') {
    return {
      ok: false,
      reason: 'INVALID_AUDIO',
      message: 'Audio track must be either sub or dub.',
    };
  }

  return {
    ok: true,
    url: `${VIDLY_ORIGIN}/anime/mal/${malId}/${episodeNumber}/${audioMode}`,
    kind: 'anime',
    identifierType: 'mal',
    identifierValue: malId,
    episodeNumber,
    audioMode,
  };
}

export function resolvePlaybackTarget(input: {
  kind: MediaKind;
  tmdbId: number;
  malId?: number | null;
  seasonNumber?: number;
  episodeNumber?: number;
  audioMode?: AnimeAudioMode;
}): VidlyPlaybackResult {
  if (input.kind === 'movie') {
    return buildMoviePlaybackUrl(input.tmdbId);
  }
  if (input.kind === 'tv') {
    return buildTvPlaybackUrl(input.tmdbId, input.seasonNumber ?? 1, input.episodeNumber ?? 1);
  }
  return buildAnimePlaybackUrl(input.malId ?? null, input.episodeNumber ?? 1, input.audioMode ?? 'sub');
}
