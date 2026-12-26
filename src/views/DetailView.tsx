import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Bookmark, Check, Film, Loader2, Play, Share2, Star } from 'lucide-react';
import { LumoraLogo } from '../components/LumoraLogo.tsx';
import { MediaShelf } from '../components/MediaShelf.tsx';
import { SetupNotice } from '../components/SetupNotice.tsx';
import { TrailerModal } from '../components/TrailerModal.tsx';
import {
  ApiError,
  fetchResolveMal,
  fetchSeasonEpisodes,
  fetchTitleDetail,
} from '../lib/api.ts';
import { makeMediaKey, optimizeImageUrl } from '../lib/storage.ts';
import type {
  AnimeAudioMode,
  EpisodeItem,
  MalResolution,
  MediaDetail,
  MediaKind,
  MediaSummary,
} from '../types.ts';

interface DetailViewProps {
  kind: MediaKind;
  tmdbId: number;
  defaultAudio: AnimeAudioMode;
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onBack: () => void;
  onPlay: (target: {
    detail: MediaDetail;
    season?: number;
    episode?: number;
    audio?: AnimeAudioMode;
    malId?: number | null;
  }) => void;
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onShare: (title: string) => void;
  onOpenPreferences: () => void;
}

export function DetailView({
  kind,
  tmdbId,
  defaultAudio,
  savedKeys,
  imageQuality,
  onBack,
  onPlay,
  onOpenItem,
  onToggleSave,
  onShare,
  onOpenPreferences,
}: DetailViewProps) {
  const [detail, setDetail] = useState<MediaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notConfigured, setNotConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [audioMode, setAudioMode] = useState<AnimeAudioMode>(defaultAudio);

  const [malResolution, setMalResolution] = useState<MalResolution | null>(null);
  const [malLoading, setMalLoading] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  useEffect(() => {
    setAudioMode(defaultAudio);
  }, [defaultAudio, tmdbId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNotConfigured(false);
    setDetail(null);
    setEpisodes([]);
    setMalResolution(null);
    setTrailerOpen(false);

    fetchTitleDetail(kind, tmdbId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setDetail(res);
        const firstSeason = res.seasons[0]?.seasonNumber ?? 1;
        setSelectedSeason(firstSeason);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.code === 'TMDB_NOT_CONFIGURED') {
          setNotConfigured(true);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load title details.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [kind, tmdbId]);

  // Load episodes for TV and Anime
  useEffect(() => {
    if (!detail || (detail.kind !== 'tv' && detail.kind !== 'anime')) return;
    if (detail.seasons.length === 0) return;

    const controller = new AbortController();
    setEpisodesLoading(true);
    fetchSeasonEpisodes(detail.tmdbId, selectedSeason, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setEpisodes(res.episodes);
      })
      .catch(() => {
        if (!controller.signal.aborted) setEpisodes([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setEpisodesLoading(false);
      });

    return () => controller.abort();
  }, [detail, selectedSeason]);

  // Resolve authentic MyAnimeList ID for anime titles via backend proxy
  useEffect(() => {
    if (!detail || detail.kind !== 'anime') return;

    const controller = new AbortController();
    setMalLoading(true);
    fetchResolveMal(
      {
        tmdbId: detail.tmdbId,
        title: detail.title,
        originalTitle: detail.originalTitle,
        year: detail.releaseYear,
      },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) setMalResolution(res);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMalResolution({
            status: 'unavailable',
            malId: null,
            matchedTitle: null,
            matchedYear: null,
            confidence: 0,
            episodes: null,
            source: 'jikan-v4',
            message: 'Unable to verify a MyAnimeList identifier right now.',
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setMalLoading(false);
      });

    return () => controller.abort();
  }, [detail]);

  if (notConfigured) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-12">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[13px] text-[#8E9299] hover:text-[#F2EFE8] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <SetupNotice onOpenPreferences={onOpenPreferences} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-16">
        <div className="h-[46vh] rounded-xl bg-[#11151B] border border-white/8 animate-pulse mb-8" />
        <div className="h-8 w-80 rounded bg-[#151921] animate-pulse mb-4" />
        <div className="h-4 w-full max-w-2xl rounded bg-[#11151B] animate-pulse" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[13px] text-[#8E9299] hover:text-[#F2EFE8] mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div className="rounded-xl border border-white/10 bg-[#11151B] p-8 flex items-start gap-4">
          <LumoraLogo showWordmark={false} size="md" tone="light" className="shrink-0 opacity-85" />
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#F2EFE8]">Title unavailable</h1>
            <p className="text-[14px] text-[#8E9299] mt-2">{error || 'Unable to load details.'}</p>
          </div>
        </div>
      </div>
    );
  }

  const isSaved = savedKeys.has(makeMediaKey(detail.kind, detail.tmdbId));
  const backdropUrl = optimizeImageUrl(detail.backdropUrl, imageQuality);
  const posterUrl = optimizeImageUrl(detail.posterUrl, imageQuality);
  const animePlayable = detail.kind !== 'anime' || Boolean(malResolution?.status === 'resolved' && malResolution.malId);

  const handleWatchPrimary = () => {
    if (detail.kind === 'movie') {
      onPlay({ detail });
    } else if (detail.kind === 'tv') {
      const firstEp = episodes[0]?.episodeNumber ?? 1;
      onPlay({ detail, season: selectedSeason, episode: firstEp });
    } else {
      if (!malResolution?.malId) return;
      onPlay({ detail, episode: 1, audio: audioMode, malId: malResolution.malId });
    }
  };

  return (
    <div className="animate-lumora-enter pb-16">
      {/* Backdrop Hero */}
      <section className="relative w-full min-h-[62vh] flex items-end overflow-hidden bg-[#080A0D]">
        {backdropUrl && (
          <img
            src={backdropUrl}
            alt={`${detail.title} backdrop`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#080A0D] via-[#080A0D]/75 to-[#080A0D]/35"
        />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-12">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-[12px] font-medium text-[#F2EFE8]/75 hover:text-[#F2EFE8] transition-colors mb-8 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.8} />
            Back
          </button>

          <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] lg:grid-cols-[250px_1fr] gap-8 lg:gap-12 items-end">
            {/* Poster */}
            <div className="hidden md:block aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#11151B] border border-white/10">
              {posterUrl ? (
                <img
                  src={posterUrl}
                  alt={`${detail.title} poster`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-4 text-center font-display text-lg font-medium text-[#F2EFE8]/70">
                  {detail.title}
                </div>
              )}
            </div>

            {/* Metadata */}
            <div className="max-w-3xl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] font-medium text-[#F2EFE8]/85 tabular-nums mb-3">
                <span className="uppercase tracking-[0.1em] text-[#8E9299]">
                  {detail.kind === 'tv' ? 'TV Series' : detail.kind === 'anime' ? 'Anime' : 'Movie'}
                </span>
                {detail.releaseYear && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span>{detail.releaseYear}</span>
                  </>
                )}
                {detail.runtime && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span>{detail.runtime} min</span>
                  </>
                )}
                {detail.numberOfSeasons && detail.kind !== 'movie' && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span>
                      {detail.numberOfSeasons} {detail.numberOfSeasons === 1 ? 'Season' : 'Seasons'}
                    </span>
                  </>
                )}
                {detail.rating !== null && (
                  <>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#F2EFE8]">
                      <Star className="w-3.5 h-3.5 fill-[#F2EFE8]" />
                      {detail.rating.toFixed(1)}
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display text-[clamp(2.1rem,4.4vw,3.75rem)] font-bold tracking-tight text-[#F2EFE8] leading-[1.06] text-balance">
                {detail.title}
              </h1>

              {detail.originalTitle && (
                <p className="text-[14px] text-[#8E9299] mt-1.5">{detail.originalTitle}</p>
              )}

              {detail.tagline && (
                <p className="text-[15px] text-[#F2EFE8]/75 mt-3">{detail.tagline}</p>
              )}

              {detail.genres.length > 0 && (
                <p className="text-[13px] text-[#8E9299] mt-3.5">
                  {detail.genres.map((g) => g.name).join(' · ')}
                </p>
              )}

              {detail.overview && (
                <p className="text-[15px] text-[#F2EFE8]/85 leading-[1.68] mt-5 max-w-[65ch]">
                  {detail.overview}
                </p>
              )}

              {/* Anime audio track toggle & verified MAL ID status */}
              {detail.kind === 'anime' && (
                <div className="mt-6 pt-5 border-t border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#11151B] border border-white/10" role="group" aria-label="Anime audio mode">
                      {(['sub', 'dub'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setAudioMode(mode)}
                          className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                            audioMode === mode
                              ? 'bg-[#F2EFE8] text-[#080A0D]'
                              : 'text-[#8E9299] hover:text-[#F2EFE8]'
                          }`}
                        >
                          {mode === 'sub' ? 'Subbed' : 'Dubbed'}
                        </button>
                      ))}
                    </div>

                    <div className="text-[12px] tabular-nums">
                      {malLoading ? (
                        <span className="inline-flex items-center gap-1.5 text-[#8E9299]">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Verifying MyAnimeList ID…
                        </span>
                      ) : malResolution?.status === 'resolved' && malResolution.malId ? (
                        <span className="text-[#F2EFE8]/85">
                          MAL ID {malResolution.malId} verified
                          {malResolution.matchedYear ? ` · ${malResolution.matchedYear}` : ''}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#F2EFE8]/70">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {malResolution?.message || 'MyAnimeList ID unavailable'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  disabled={!animePlayable || (detail.kind === 'anime' && malLoading)}
                  onClick={handleWatchPrimary}
                  className="inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-[#F2EFE8] text-[#080A0D] text-[13px] font-semibold hover:bg-[#FFFFFF] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  {detail.kind === 'anime' && malLoading
                    ? 'Resolving ID…'
                    : detail.kind === 'anime' && !animePlayable
                      ? 'Playback Unavailable'
                      : 'Watch Now'}
                </button>

                {detail.trailerKey && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white/10 backdrop-blur-sm border border-white/15 text-[#F2EFE8] text-[13px] font-medium hover:bg-white/16 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Film className="w-4 h-4" strokeWidth={1.7} />
                    Trailer
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleSave(detail)}
                  className={`inline-flex items-center gap-2 px-5 py-3 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isSaved
                      ? 'border-[#F2EFE8]/60 text-[#F2EFE8] bg-white/12'
                      : 'border-white/15 text-[#F2EFE8]/90 hover:border-white/35'
                  }`}
                >
                  {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" strokeWidth={1.6} />}
                  {isSaved ? 'In Watchlist' : 'Watchlist'}
                </button>

                <button
                  type="button"
                  onClick={() => onShare(detail.title)}
                  className="inline-flex items-center gap-2 px-4 py-3 rounded-lg border border-white/15 text-[#F2EFE8]/85 text-[13px] font-medium hover:border-white/35 hover:text-[#F2EFE8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4" strokeWidth={1.6} />
                  Share
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-16 mt-12">
        {/* Season & Episode Selector for Series / Anime */}
        {(detail.kind === 'tv' || detail.kind === 'anime') && detail.seasons.length > 0 && (
          <section>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/8 pb-4 mb-6">
              <div>
                <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F2EFE8]">Episodes</h2>
                <p className="text-[13px] text-[#8E9299] mt-1">
                  {detail.kind === 'anime'
                    ? 'Anime playback uses the verified MyAnimeList series episode index.'
                    : 'Select a season and episode to begin viewing.'}
                </p>
              </div>

              <select
                value={String(selectedSeason)}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                aria-label="Select season"
                className="h-10 px-4 rounded-lg bg-[#11151B] border border-white/12 text-[13px] text-[#F2EFE8] focus:border-[#F2EFE8]/45 focus:outline-none cursor-pointer"
              >
                {detail.seasons.map((season) => (
                  <option key={season.seasonNumber} value={String(season.seasonNumber)}>
                    {season.name} ({season.episodeCount} eps)
                  </option>
                ))}
              </select>
            </div>

            {episodesLoading ? (
              <div className="flex items-center gap-2.5 text-[14px] text-[#8E9299] py-6">
                <Loader2 className="w-4 h-4 animate-spin text-[#F2EFE8]" />
                Loading episodes…
              </div>
            ) : episodes.length === 0 ? (
              <p className="text-[14px] text-[#8E9299] py-4">Episode descriptions are not available for this season.</p>
            ) : (
              <div className="divide-y divide-white/8 border-y border-white/8">
                {episodes.map((ep) => {
                  const canPlayEp = detail.kind !== 'anime' || Boolean(malResolution?.malId);
                  return (
                    <div
                      key={`${ep.seasonNumber}-${ep.episodeNumber}`}
                      className="py-5 grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-4 sm:gap-6 items-start hover:bg-[#11151B]/80 px-2 rounded-lg transition-colors"
                    >
                      <button
                        type="button"
                        disabled={!canPlayEp}
                        onClick={() =>
                          onPlay({
                            detail,
                            season: ep.seasonNumber,
                            episode: ep.episodeNumber,
                            audio: detail.kind === 'anime' ? audioMode : undefined,
                            malId: detail.kind === 'anime' ? malResolution?.malId : null,
                          })
                        }
                        className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-[#151921] border border-white/8 cursor-pointer disabled:cursor-not-allowed group"
                        aria-label={`Play episode ${ep.episodeNumber}: ${ep.name}`}
                      >
                        {ep.stillUrl ? (
                          <img
                            src={optimizeImageUrl(ep.stillUrl, imageQuality) || ep.stillUrl}
                            alt={ep.name}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[12px] text-[#8E9299] tabular-nums">
                            Episode {ep.episodeNumber}
                          </div>
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[12px] text-[#F2EFE8]/85 tabular-nums mb-1">
                          <span>Episode {ep.episodeNumber}</span>
                          {ep.runtime && (
                            <>
                              <span className="text-white/25" aria-hidden="true">·</span>
                              <span className="text-[#8E9299]">{ep.runtime} min</span>
                            </>
                          )}
                          {ep.airDate && (
                            <>
                              <span className="text-white/25" aria-hidden="true">·</span>
                              <span className="text-[#8E9299]">{ep.airDate}</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-[15px] font-medium text-[#F2EFE8]">{ep.name}</h3>
                        {ep.overview && (
                          <p className="text-[13px] text-[#8E9299] leading-relaxed mt-1.5 max-w-[65ch] line-clamp-3">
                            {ep.overview}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!canPlayEp}
                        onClick={() =>
                          onPlay({
                            detail,
                            season: ep.seasonNumber,
                            episode: ep.episodeNumber,
                            audio: detail.kind === 'anime' ? audioMode : undefined,
                            malId: detail.kind === 'anime' ? malResolution?.malId : null,
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-white/15 text-[12px] font-medium text-[#F2EFE8] hover:bg-[#F2EFE8] hover:text-[#080A0D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Play
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Creators & Key Facts */}
        {(detail.creators.length > 0 || detail.productionCountries.length > 0 || detail.status) && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 border-t border-white/8 pt-10">
            <div className="lg:col-span-4">
              <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2EFE8] mb-4">Details</h2>
              <dl className="space-y-2.5 text-[13px] divide-y divide-white/6">
                {detail.status && (
                  <div className="flex justify-between gap-4 pt-2">
                    <dt className="text-[#8E9299]">Status</dt>
                    <dd className="text-[#F2EFE8]">{detail.status}</dd>
                  </div>
                )}
                {detail.releaseDate && (
                  <div className="flex justify-between gap-4 pt-2">
                    <dt className="text-[#8E9299]">Release</dt>
                    <dd className="text-[#F2EFE8] tabular-nums">{detail.releaseDate}</dd>
                  </div>
                )}
                {detail.productionCountries.length > 0 && (
                  <div className="flex justify-between gap-4 pt-2">
                    <dt className="text-[#8E9299]">Origin</dt>
                    <dd className="text-[#F2EFE8] text-right">{detail.productionCountries.slice(0, 2).join(', ')}</dd>
                  </div>
                )}
                {detail.spokenLanguages.length > 0 && (
                  <div className="flex justify-between gap-4 pt-2">
                    <dt className="text-[#8E9299]">Languages</dt>
                    <dd className="text-[#F2EFE8] text-right">{detail.spokenLanguages.slice(0, 3).join(', ')}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 pt-2">
                  <dt className="text-[#8E9299]">TMDB ID</dt>
                  <dd className="text-[#8E9299] tabular-nums">{detail.tmdbId}</dd>
                </div>
                {detail.kind === 'anime' && malResolution?.malId && (
                  <div className="flex justify-between gap-4 pt-2">
                    <dt className="text-[#8E9299]">MAL ID</dt>
                    <dd className="text-[#F2EFE8] tabular-nums">{malResolution.malId}</dd>
                  </div>
                )}
              </dl>
            </div>

            {detail.creators.length > 0 && (
              <div className="lg:col-span-8">
                <h2 className="font-display text-xl font-semibold tracking-tight text-[#F2EFE8] mb-4">
                  {detail.kind === 'movie' ? 'Direction & Crew' : 'Creators'}
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                  {detail.creators.map((person) => (
                    <div key={`${person.id}-${person.job}`} className="border-t border-white/10 pt-3">
                      <p className="text-[14px] font-medium text-[#F2EFE8]">{person.name}</p>
                      <p className="text-[12px] text-[#8E9299] mt-0.5">{person.job}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Cast */}
        {detail.cast.length > 0 && (
          <section>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F2EFE8] border-b border-white/8 pb-3 mb-6">
              Cast
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-4">
              {detail.cast.slice(0, 14).map((member) => (
                <div key={member.id} className="space-y-2">
                  <div className="aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#11151B] border border-white/8">
                    {member.profileUrl ? (
                      <img
                        src={member.profileUrl}
                        alt={member.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-2 text-center text-[11px] text-[#8E9299]">
                        {member.name}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium text-[#F2EFE8] truncate">{member.name}</p>
                    {member.character && <p className="text-[11px] text-[#8E9299] truncate">{member.character}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Recommendations & Related */}
      <div className="space-y-12 mt-16">
        {detail.recommendations.length > 0 && (
          <MediaShelf
            title="More Like This"
            items={detail.recommendations}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
          />
        )}
        {detail.similar.length > 0 && (
          <MediaShelf
            title="Related Titles"
            items={detail.similar}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
          />
        )}
      </div>

      <TrailerModal
        open={trailerOpen}
        youtubeKey={detail.trailerKey ?? null}
        title={detail.title}
        onClose={() => setTrailerOpen(false)}
      />
    </div>
  );
}
