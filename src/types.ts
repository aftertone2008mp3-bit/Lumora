export type MediaKind = 'movie' | 'tv' | 'anime';

export type AnimeAudioMode = 'sub' | 'dub';

export type RouteId =
  | 'home'
  | 'movies'
  | 'series'
  | 'anime'
  | 'discover'
  | 'search'
  | 'mylist'
  | 'detail'
  | 'player';

export interface GenreItem {
  id: number;
  name: string;
}

export interface MediaSummary {
  tmdbId: number;
  malId: number | null;
  kind: MediaKind;
  title: string;
  originalTitle?: string;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string;
  releaseYear: string;
  rating: number | null;
  voteCount: number;
  genreIds: number[];
  originalLanguage?: string;
  popularity?: number;
  trailerKey?: string | null;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface CrewMember {
  id: number;
  name: string;
  job: string;
  profileUrl: string | null;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
  overview: string;
  episodeCount: number;
  airDate: string | null;
  posterUrl: string | null;
}

export interface EpisodeItem {
  episodeNumber: number;
  seasonNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  runtime: number | null;
  stillUrl: string | null;
  rating: number | null;
}

export interface MediaDetail extends MediaSummary {
  tagline: string;
  genres: GenreItem[];
  runtime: number | null;
  episodeRunTime: number | null;
  status: string;
  numberOfSeasons: number | null;
  numberOfEpisodes: number | null;
  spokenLanguages: string[];
  productionCountries: string[];
  cast: CastMember[];
  creators: CrewMember[];
  seasons: SeasonSummary[];
  recommendations: MediaSummary[];
  similar: MediaSummary[];
  trailerUrl: string | null;
}

export interface MalResolution {
  status: 'resolved' | 'unmatched' | 'unavailable';
  malId: number | null;
  matchedTitle: string | null;
  matchedYear: number | null;
  confidence: number;
  episodes: number | null;
  source: 'anilist-mal' | 'jikan-v4';
  message: string;
}

export interface HomePayload {
  configured: boolean;
  featured: MediaSummary | null;
  trending: MediaSummary[];
  popularMovies: MediaSummary[];
  popularSeries: MediaSummary[];
  popularAnime: MediaSummary[];
  topRated: MediaSummary[];
  hiddenGems: MediaSummary[];
  recentlyAdded: MediaSummary[];
}

export interface PagedResponse<T> {
  page: number;
  totalPages: number;
  totalResults: number;
  results: T[];
}

export interface ServerStatus {
  tmdbConfigured: boolean;
  animeResolverConfigured: boolean;
  environment: string;
}

export interface RecentlyViewedEntry {
  key: string;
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
  viewedAt: number;
}

export interface UserPreferences {
  defaultAudio: AnimeAudioMode;
  imageQuality: 'standard' | 'saver';
  reducedMotion: boolean;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'movies' }
  | { page: 'series' }
  | { page: 'anime' }
  | { page: 'discover' }
  | { page: 'search'; initialQuery?: string }
  | { page: 'mylist' }
  | { page: 'detail'; kind: MediaKind; tmdbId: number }
  | {
      page: 'player';
      kind: MediaKind;
      tmdbId: number;
      season?: number;
      episode?: number;
      audio?: AnimeAudioMode;
      malId?: number | null;
    };
