import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, Bookmark, Check, ChevronRight, Loader2 } from 'lucide-react';
import { MediaShelf } from '../components/MediaShelf.tsx';
import { fetchResolveMal, fetchSeasonEpisodes, fetchTitleDetail } from '../lib/api.ts';
import { resolvePlaybackTarget } from '../lib/vidly.ts';
import { makeMediaKey } from '../lib/storage.ts';
import type {
  AnimeAudioMode,
  EpisodeItem,
  MalResolution,
  MediaDetail,
  MediaKind,
  MediaSummary,
} from '../types.ts';

interface PlayerViewProps {
  kind: MediaKind;
  tmdbId: number;
  initialSeason?: number;
  initialEpisode?: number;
  initialAudio?: AnimeAudioMode;
  initialMalId?: number | null;
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onBackToDetails: (kind: MediaKind, tmdbId: number) => void;
  onReturnBrowsing: () => void;
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onRecordHistory: (entry: {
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
  }) => void;
  onUpdateRouteParams: (next: {
    season?: number;
    episode?: number;
    audio?: AnimeAudioMode;
    malId?: number | null;
  }) => void;
}

/**
 * Dedicated distraction-free Vidly viewing experience.
 * - Mounts ONE stable iframe keyed exclusively on the resolved Vidly URL.
 * - Never renders duplicate fullscreen buttons or duplicate back overlays inside the frame.
 * - Lets Vidly own all internal playback controls.
 * - Never claims cross-origin buffering/playback success beyond iframe load state.
 */
export function PlayerView({
  kind,
  tmdbId,
  initialSeason = 1,
  initialEpisode = 1,
  initialAudio = 'sub',
  initialMalId = null,
  savedKeys,
  imageQuality,
  onBackToDetails,
  onReturnBrowsing,
  onOpenItem,
  onToggleSave,
  onRecordHistory,
  onUpdateRouteParams,
}: PlayerViewProps) {
  const [detail, setDetail] = useState<MediaDetail | null>(null);
  const [season, setSeason] = useState<number>(initialSeason);
  const [episode, setEpisode] = useState<number>(initialEpisode);
  const [audio, setAudio] = useState<AnimeAudioMode>(initialAudio);
  const [malId, setMalId] = useState<number | null>(initialMalId);
  const [malState, setMalState] = useState<'idle' | 'loading' | 'resolved' | 'unavailable'>(
    kind !== 'anime' ? 'resolved' : initialMalId ? 'resolved' : 'loading'
  );
  const [malMessage, setMalMessage] = useState<string>('');
  const [episodes, setEpisodes] = useState<EpisodeItem[]>([]);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  // Sync only when title identity changes
  useEffect(() => {
    setSeason(initialSeason);
    setEpisode(initialEpisode);
    setAudio(initialAudio);
    setMalId(initialMalId);
    setMalState(kind !== 'anime' ? 'resolved' : initialMalId ? 'resolved' : 'loading');
  }, [kind, tmdbId]);

  // Fetch metadata quietly for surrounding details & episode navigation
  useEffect(() => {
    const controller = new AbortController();
    fetchTitleDetail(kind, tmdbId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setDetail(res);
      })
      .catch(() => {
        // Non-blocking: movie/TV playback uses tmdbId directly even if detail fetch lags
      });
    return () => controller.abort();
  }, [kind, tmdbId]);

  // Fetch episodes list for TV / Anime Next Episode navigation
  useEffect(() => {
    if (kind === 'movie') return;
    const controller = new AbortController();
    fetchSeasonEpisodes(tmdbId, season, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setEpisodes(res.episodes);
      })
      .catch(() => {
        if (!controller.signal.aborted) setEpisodes([]);
      });
    return () => controller.abort();
  }, [kind, tmdbId, season]);

  // Verify MAL ID for anime if not already provided
  useEffect(() => {
    if (kind !== 'anime' || malId) return;
    if (!detail) return;

    const controller = new AbortController();
    setMalState('loading');
    fetchResolveMal(
      {
        tmdbId: detail.tmdbId,
        title: detail.title,
        originalTitle: detail.originalTitle,
        year: detail.releaseYear,
      },
      controller.signal
    )
      .then((res: MalResolution) => {
        if (controller.signal.aborted) return;
        if (res.status === 'resolved' && res.malId) {
          setMalId(res.malId);
          setMalState('resolved');
          setMalMessage('');
          onUpdateRouteParams({ malId: res.malId });
        } else {
          setMalState('unavailable');
          setMalMessage(res.message);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMalState('unavailable');
          setMalMessage('Unable to verify a MyAnimeList ID for this anime right now.');
        }
      });

    return () => controller.abort();
  }, [kind, malId, detail, onUpdateRouteParams]);

  // Authoritative Vidly URL generation via pure adapter
  const playback = useMemo(() => {
    if (kind === 'anime' && malState === 'loading') {
      return null;
    }
    return resolvePlaybackTarget({
      kind,
      tmdbId,
      malId,
      seasonNumber: season,
      episodeNumber: episode,
      audioMode: audio,
    });
  }, [kind, tmdbId, malId, season, episode, audio, malState]);

  // Record honest local recently-viewed pointer (no fake watch-progress percentages)
  useEffect(() => {
    if (!detail || !playback?.ok) return;
    onRecordHistory({
      tmdbId: detail.tmdbId,
      malId: kind === 'anime' ? malId : null,
      kind,
      title: detail.title,
      posterUrl: detail.posterUrl,
      backdropUrl: detail.backdropUrl,
      releaseYear: detail.releaseYear,
      rating: detail.rating,
      seasonNumber: kind === 'tv' ? season : undefined,
      episodeNumber: kind !== 'movie' ? episode : undefined,
      audioMode: kind === 'anime' ? audio : undefined,
    });
  }, [detail, playback?.ok, kind, malId, season, episode, audio, onRecordHistory]);

  const currentEp = episodes.find((e) => e.episodeNumber === episode);
  const nextEp = episodes.find((e) => e.episodeNumber === episode + 1);
  const isSaved = detail ? savedKeys.has(makeMediaKey(detail.kind, detail.tmdbId)) : false;

  const handleSelectEpisode = (epNum: number) => {
    setEpisode(epNum);
    onUpdateRouteParams({
      season: kind === 'tv' ? season : undefined,
      episode: epNum,
      audio: kind === 'anime' ? audio : undefined,
      malId,
    });
  };

  const handleAudioSwitch = (mode: AnimeAudioMode) => {
    if (mode === audio) return;
    setAudio(mode);
    onUpdateRouteParams({ episode, audio: mode, malId });
  };

  return (
    <div className="pt-[calc(4rem+env(safe-area-inset-top,0px))] lg:pt-0 min-h-screen bg-[#080A0D] flex flex-col">
      {/* Main Vidly Playback Stage — zero duplicate controls over the frame */}
      <section className="w-full bg-black border-b border-white/8">
        <div className="max-w-[1600px] mx-auto w-full relative aspect-video max-h-[82vh] bg-[#000000]">
          {playback === null ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#8E9299] px-6 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#F2EFE8]" />
              <p className="text-[14px]">Verifying MyAnimeList identifier before loading player…</p>
            </div>
          ) : !playback.ok ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-4 px-6 text-center max-w-lg mx-auto">
              <AlertCircle className="w-8 h-8 text-[#F2EFE8]/80" strokeWidth={1.5} />
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#F2EFE8]">Playback unavailable</h1>
              <p className="text-[14px] text-[#8E9299] leading-relaxed">
                {malMessage || playback.message}
              </p>
              <button
                type="button"
                onClick={() => onBackToDetails(kind, tmdbId)}
                className="mt-2 px-5 py-2.5 rounded-lg text-[13px] font-medium border border-white/20 text-[#F2EFE8] hover:border-white/45 transition-colors cursor-pointer"
              >
                Return to Title Details
              </button>
            </div>
          ) : (
            <>
              {/* Subtle one-time loading layer that unmounts cleanly after iframe load */}
              {loadedUrl !== playback.url && (
                <div
                  aria-live="polite"
                  className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-[#000000] gap-3 z-0"
                >
                  <Loader2 className="w-6 h-6 animate-spin text-[#F2EFE8]" />
                  <p className="text-[13px] text-[#8E9299]">Connecting to Vidly player…</p>
                </div>
              )}
              <iframe
                key={playback.url}
                src={playback.url}
                title={detail ? `${detail.title} player` : 'LUMORA Video Player'}
                width="100%"
                height="100%"
                frameBorder="0"
                allowFullScreen
                allow="autoplay; encrypted-media; picture-in-picture"
                referrerPolicy="origin"
                onLoad={() => setLoadedUrl(playback.url)}
                className="relative z-10 w-full h-full border-0 bg-black"
              />
            </>
          )}
        </div>
      </section>

      {/* Minimal Surrounding Controls Outside the Frame */}
      <section className="max-w-[1440px] w-full mx-auto px-5 md:px-10 py-7 border-b border-white/8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium uppercase tracking-[0.1em] text-[#8E9299] tabular-nums mb-1.5">
              <span>{kind === 'tv' ? 'TV Series' : kind === 'anime' ? 'Anime' : 'Movie'}</span>
              {kind === 'tv' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F2EFE8]/85">
                    Season {season} · Episode {episode}
                  </span>
                </>
              )}
              {kind === 'anime' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F2EFE8]/85">
                    Episode {episode} · {audio.toUpperCase()}
                  </span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl text-[#F2EFE8] font-semibold tracking-tight leading-tight">
              {detail?.title || 'Now Watching'}
            </h1>

            {currentEp && (
              <p className="text-[14px] text-[#F2EFE8]/80 mt-1.5">
                {currentEp.name}
                {currentEp.overview ? ` — ${currentEp.overview}` : ''}
              </p>
            )}

            <p className="text-[12px] text-[#8E9299] mt-3">
              Playback controls, subtitles, and fullscreen are handled natively by the embedded Vidly player.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {kind === 'anime' && (
              <div className="inline-flex items-center p-1 rounded-lg bg-[#11151B] border border-white/10" role="group" aria-label="Anime audio track">
                {(['sub', 'dub'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleAudioSwitch(mode)}
                    className={`px-3.5 py-1.5 rounded-md text-[12px] font-medium uppercase tracking-[0.06em] transition-colors cursor-pointer ${
                      audio === mode
                        ? 'bg-[#F2EFE8] text-[#080A0D]'
                        : 'text-[#8E9299] hover:text-[#F2EFE8]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            )}

            {kind !== 'movie' && nextEp && (
              <button
                type="button"
                onClick={() => handleSelectEpisode(nextEp.episodeNumber)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F2EFE8] text-[#080A0D] text-[12px] font-semibold hover:bg-[#FFFFFF] transition-colors cursor-pointer whitespace-nowrap"
              >
                Next Episode ({nextEp.episodeNumber})
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            {detail && (
              <button
                type="button"
                onClick={() => onToggleSave(detail)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isSaved
                    ? 'border-[#F2EFE8]/55 text-[#F2EFE8] bg-white/10'
                    : 'border-white/15 text-[#F2EFE8]/85 hover:border-white/35'
                }`}
              >
                {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" strokeWidth={1.6} />}
                {isSaved ? 'Saved' : 'Watchlist'}
              </button>
            )}

            <button
              type="button"
              onClick={onReturnBrowsing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-white/15 text-[12px] font-medium text-[#8E9299] hover:text-[#F2EFE8] hover:border-white/35 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Browse
            </button>
          </div>
        </div>

        {/* Episode Picker Strip for Series / Anime */}
        {kind !== 'movie' && episodes.length > 0 && (
          <div className="mt-7 pt-5 border-t border-white/8">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h2 className="text-[12px] font-medium uppercase tracking-[0.12em] text-[#8E9299]">
                {kind === 'tv' ? `Season ${season} Episodes` : 'Episodes'}
              </h2>
              {kind === 'tv' && detail && detail.seasons.length > 1 && (
                <select
                  value={String(season)}
                  onChange={(e) => {
                    const nextSeason = Number(e.target.value);
                    setSeason(nextSeason);
                    setEpisode(1);
                    onUpdateRouteParams({ season: nextSeason, episode: 1 });
                  }}
                  aria-label="Change season"
                  className="h-8 px-2.5 rounded-lg bg-[#11151B] border border-white/10 text-[12px] text-[#F2EFE8] focus:border-[#F2EFE8]/45 focus:outline-none cursor-pointer"
                >
                  {detail.seasons.map((s) => (
                    <option key={s.seasonNumber} value={String(s.seasonNumber)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="shelf-scroll flex gap-2 overflow-x-auto pb-1">
              {episodes.map((ep) => {
                const active = ep.episodeNumber === episode;
                return (
                  <button
                    key={ep.episodeNumber}
                    type="button"
                    onClick={() => handleSelectEpisode(ep.episodeNumber)}
                    className={`px-3.5 py-2 rounded-lg text-[12px] tabular-nums border shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#F2EFE8] border-[#F2EFE8] text-[#080A0D] font-semibold'
                        : 'bg-[#11151B] border-white/10 text-[#F2EFE8]/80 hover:border-white/30'
                    }`}
                  >
                    Ep {ep.episodeNumber}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Related Titles */}
      {detail && (detail.recommendations.length > 0 || detail.similar.length > 0) && (
        <div className="py-12 space-y-12">
          <MediaShelf
            title="More Like This"
            items={detail.recommendations.length > 0 ? detail.recommendations : detail.similar}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
          />
        </div>
      )}
    </div>
  );
}
