import { useMemo, useState } from 'react';
import { Bookmark, Check, Info, Play, PlayCircle } from 'lucide-react';
import { LumoraLogo } from '../components/LumoraLogo.tsx';
import { MediaShelf } from '../components/MediaShelf.tsx';
import { SetupNotice } from '../components/SetupNotice.tsx';
import { TrailerModal } from '../components/TrailerModal.tsx';
import { HERO_FALLBACK_IMAGE } from '../data/site.ts';
import { makeMediaKey, optimizeImageUrl } from '../lib/storage.ts';
import type { AppRoute, HomePayload, MediaSummary, RecentlyViewedEntry } from '../types.ts';

interface HomeViewProps {
  data: HomePayload | null;
  loading: boolean;
  error: string | null;
  watchlist: MediaSummary[];
  savedKeys: Set<string>;
  recentlyViewed: RecentlyViewedEntry[];
  imageQuality: 'standard' | 'saver';
  onRetry: () => void;
  onNavigate: (route: AppRoute) => void;
  onOpenItem: (item: MediaSummary) => void;
  onPlayItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onOpenPreferences: () => void;
}

export function HomeView({
  data,
  loading,
  error,
  watchlist,
  savedKeys,
  recentlyViewed,
  imageQuality,
  onRetry,
  onNavigate,
  onOpenItem,
  onPlayItem,
  onToggleSave,
  onOpenPreferences,
}: HomeViewProps) {
  const [trailerOpen, setTrailerOpen] = useState(false);

  const featured = data?.featured ?? null;
  const heroBg = optimizeImageUrl(featured?.backdropUrl || HERO_FALLBACK_IMAGE, imageQuality) || HERO_FALLBACK_IMAGE;

  const recentItems = useMemo<MediaSummary[]>(
    () =>
      recentlyViewed.map((entry) => ({
        tmdbId: entry.tmdbId,
        malId: entry.malId,
        kind: entry.kind,
        title: entry.title,
        overview: '',
        posterPath: null,
        backdropPath: null,
        posterUrl: entry.posterUrl,
        backdropUrl: entry.backdropUrl,
        releaseDate: entry.releaseYear,
        releaseYear: entry.releaseYear,
        rating: entry.rating,
        voteCount: 0,
        genreIds: [],
      })),
    [recentlyViewed]
  );

  const isFeaturedSaved = featured ? savedKeys.has(makeMediaKey(featured.kind, featured.tmdbId)) : false;

  return (
    <div className="space-y-12 sm:space-y-14 pb-6">
      {/* Featured Hero */}
      <section className="relative min-h-[72vh] sm:min-h-[78vh] w-full flex items-end overflow-hidden bg-canvas">
        <img
          src={heroBg}
          alt={featured ? `${featured.title} backdrop` : 'LUMORA featured showcase'}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-canvas via-canvas/60 to-canvas/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-canvas/94 via-canvas/48 to-transparent"
        />

        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-5 md:px-10 pt-28 pb-12 sm:pb-16 animate-lumora-enter">
          {featured ? (
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-silver tabular-nums mb-3">
                <span className="text-champagne">
                  Featured {featured.kind === 'tv' ? 'Series' : featured.kind === 'anime' ? 'Anime' : 'Movie'}
                </span>
                {featured.releaseYear && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{featured.releaseYear}</span>
                  </>
                )}
                {featured.rating !== null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-ivory">{featured.rating.toFixed(1)}</span>
                  </>
                )}
              </div>

              <h1 className="text-[clamp(2.25rem,4.8vw,3.75rem)] font-semibold text-ivory leading-[1.06] tracking-[-0.03em] text-balance">
                {featured.title}
              </h1>

              {featured.overview && (
                <p className="text-[15px] text-silver leading-[1.6] mt-4 max-w-[54ch] line-clamp-3">
                  {featured.overview}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => onPlayItem(featured)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-champagne text-canvas text-[14px] font-semibold hover:bg-champagne-hover transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" strokeWidth={1.8} />
                  Watch Now
                </button>

                <button
                  type="button"
                  onClick={() => onOpenItem(featured)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-edge bg-surface/90 text-ivory text-[14px] font-medium hover:bg-elevated hover:border-champagne/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Info className="w-4 h-4" strokeWidth={1.7} />
                  More Info
                </button>

                {featured.trailerKey && (
                  <button
                    type="button"
                    onClick={() => setTrailerOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-edge bg-surface/80 text-ivory/90 text-[14px] font-medium hover:bg-elevated hover:border-champagne/50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <PlayCircle className="w-4 h-4" strokeWidth={1.7} />
                    Trailer
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleSave(featured)}
                  className={`h-[46px] w-[46px] rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                    isFeaturedSaved
                      ? 'bg-champagne border-champagne text-canvas'
                      : 'bg-surface/80 border-edge text-ivory hover:bg-elevated hover:border-champagne/60'
                  }`}
                  aria-label={isFeaturedSaved ? 'Remove from Watchlist' : 'Add to Watchlist'}
                  title={isFeaturedSaved ? 'In Watchlist' : 'Add to Watchlist'}
                >
                  {isFeaturedSaved ? <Check className="w-4 h-4" strokeWidth={2.2} /> : <Bookmark className="w-4 h-4" strokeWidth={1.7} />}
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-xl">
              <LumoraLogo size="md" tone="light" animated className="mb-5" />
              <h1 className="text-[clamp(2.25rem,4.8vw,3.75rem)] font-semibold text-ivory leading-[1.06] tracking-[-0.03em] text-balance">
                Discover beyond the screen.
              </h1>
              <p className="text-[15px] text-silver leading-[1.6] mt-4 max-w-[48ch]">
                Browse movies, TV series, and anime in one place with personal watchlists and distraction-free playback.
              </p>

              <div className="flex flex-wrap items-center gap-3 mt-7">
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'discover' })}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-champagne text-canvas text-[14px] font-semibold hover:bg-champagne-hover transition-colors cursor-pointer whitespace-nowrap"
                >
                  Explore Discover
                </button>
                <button
                  type="button"
                  onClick={onOpenPreferences}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-edge bg-surface/90 text-ivory text-[14px] font-medium hover:bg-elevated hover:border-champagne/50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Connection Status
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Loading Skeleton */}
      {loading && (
        <section className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-10">
          {Array.from({ length: 2 }).map((_, shelfIdx) => (
            <div key={shelfIdx}>
              <div className="h-6 w-44 rounded bg-elevated mb-4 animate-pulse" />
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="aspect-[2/3] rounded-lg bg-surface animate-pulse" />
                    <div className="h-3.5 w-3/4 rounded bg-elevated animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-surface animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Error State */}
      {!loading && error && (
        <section className="max-w-[1440px] mx-auto px-5 md:px-10">
          <div className="rounded-xl border border-edge bg-surface p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <LumoraLogo showWordmark={false} size="md" tone="light" className="shrink-0 mt-0.5 opacity-90" />
              <div>
                <h2 className="text-lg font-semibold text-ivory">Catalog temporarily unavailable</h2>
                <p className="text-[14px] text-silver mt-1">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-6 py-2.5 rounded-lg text-[13px] bg-champagne text-canvas font-semibold hover:bg-champagne-hover transition-colors cursor-pointer shrink-0"
            >
              Retry
            </button>
          </div>
        </section>
      )}

      {/* Server Config Notice */}
      {!loading && data && !data.configured && (
        <section className="max-w-[1440px] mx-auto px-5 md:px-10">
          <SetupNotice onOpenPreferences={onOpenPreferences} />
        </section>
      )}

      {/* Continue Watching (only when viewing history exists) */}
      {recentItems.length > 0 && (
        <MediaShelf
          title="Continue Watching"
          items={recentItems}
          savedKeys={savedKeys}
          imageQuality={imageQuality}
          onOpenItem={onOpenItem}
          onToggleSave={onToggleSave}
          onViewAll={() => onNavigate({ page: 'mylist' })}
          variant="landscape"
        />
      )}

      {/* My Watchlist */}
      {watchlist.length > 0 && (
        <MediaShelf
          title="My Watchlist"
          items={watchlist}
          savedKeys={savedKeys}
          imageQuality={imageQuality}
          onOpenItem={onOpenItem}
          onToggleSave={onToggleSave}
          onViewAll={() => onNavigate({ page: 'mylist' })}
        />
      )}

      {/* Core Streaming Carousels */}
      {data?.configured && (
        <>
          <MediaShelf
            title="Trending Movies"
            items={data.trending}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'movies' })}
          />

          <MediaShelf
            title="Popular Movies"
            items={data.popularMovies}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'movies' })}
          />

          <MediaShelf
            title="Popular TV Series"
            items={data.popularSeries}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'series' })}
            variant="landscape"
          />

          <MediaShelf
            title="Recently Added"
            items={data.recentlyAdded}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'movies' })}
          />

          <MediaShelf
            title="Top Rated"
            items={data.topRated}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'movies' })}
          />

          <MediaShelf
            title="Hidden Gems"
            items={data.hiddenGems}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'discover' })}
          />

          <MediaShelf
            title="Popular Anime"
            items={data.popularAnime}
            savedKeys={savedKeys}
            imageQuality={imageQuality}
            onOpenItem={onOpenItem}
            onToggleSave={onToggleSave}
            onViewAll={() => onNavigate({ page: 'anime' })}
          />
        </>
      )}

      {featured?.trailerKey && (
        <TrailerModal
          open={trailerOpen}
          title={featured.title}
          youtubeKey={featured.trailerKey}
          onClose={() => setTrailerOpen(false)}
        />
      )}
    </div>
  );
}
