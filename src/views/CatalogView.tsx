import { useCallback, useEffect, useState } from 'react';
import { Loader2, RotateCcw, Search } from 'lucide-react';
import { LumoraLogo } from '../components/LumoraLogo.tsx';
import { MediaCard } from '../components/MediaCard.tsx';
import { SetupNotice } from '../components/SetupNotice.tsx';
import { ApiError, fetchCatalog, fetchDiscover, fetchGenres, fetchSearch } from '../lib/api.ts';
import { makeMediaKey } from '../lib/storage.ts';
import type { GenreItem, MediaKind, MediaSummary } from '../types.ts';

interface CatalogViewProps {
  mode: 'movies' | 'series' | 'anime' | 'discover';
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onOpenPreferences: () => void;
}

const CATEGORY_TABS: Record<'movies' | 'series' | 'anime', Array<{ id: string; label: string }>> = {
  movies: [
    { id: 'trending', label: 'Trending' },
    { id: 'popular', label: 'Popular' },
    { id: 'top_rated', label: 'Top Rated' },
    { id: 'upcoming', label: 'Upcoming' },
  ],
  series: [
    { id: 'trending', label: 'Trending' },
    { id: 'popular', label: 'Popular' },
    { id: 'top_rated', label: 'Top Rated' },
    { id: 'airing', label: 'On the Air' },
  ],
  anime: [
    { id: 'popular', label: 'Popular' },
    { id: 'trending', label: 'Trending' },
    { id: 'top_rated', label: 'Top Rated' },
    { id: 'seasonal', label: 'Seasonal' },
  ],
};

const MODE_COPY: Record<CatalogViewProps['mode'], { title: string; description: string }> = {
  movies: {
    title: 'Movies',
    description: 'Browse trending, popular, top rated, and upcoming releases.',
  },
  series: {
    title: 'TV Series',
    description: 'Explore popular shows, limited series, and currently airing seasons.',
  },
  anime: {
    title: 'Anime',
    description: 'Japanese animation with automatic MyAnimeList ID verification for playback.',
  },
  discover: {
    title: 'Discover',
    description: 'Filter movies, TV series, and anime by genre, release year, and rating.',
  },
};

export function CatalogView({
  mode,
  savedKeys,
  imageQuality,
  onOpenItem,
  onToggleSave,
  onOpenPreferences,
}: CatalogViewProps) {
  const [category, setCategory] = useState<string>(mode === 'anime' ? 'popular' : 'trending');
  const [discoverType, setDiscoverType] = useState<MediaKind>('movie');
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [sort, setSort] = useState<string>('popularity');
  const [year, setYear] = useState<string>('');
  const [minRating, setMinRating] = useState<number>(0);
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');

  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [items, setItems] = useState<MediaSummary[]>([]);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [notConfigured, setNotConfigured] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCategory(mode === 'anime' ? 'popular' : 'trending');
    setSelectedGenre('');
    setSort('popularity');
    setYear('');
    setMinRating(0);
    setSearchInput('');
    setDebouncedQuery('');
    setPage(1);
    setItems([]);
  }, [mode]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(searchInput.trim()), 320);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const genreType: 'movie' | 'tv' =
      mode === 'movies' || (mode === 'discover' && discoverType === 'movie') ? 'movie' : 'tv';

    fetchGenres(genreType, controller.signal)
      .then((res) => setGenres(res.genres.filter((g) => (mode === 'anime' ? g.id !== 16 : true))))
      .catch(() => {
        if (!controller.signal.aborted) setGenres([]);
      });
    return () => controller.abort();
  }, [mode, discoverType]);

  const loadPage = useCallback(
    async (targetPage: number, append: boolean, signal?: AbortSignal) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      setNotConfigured(false);

      try {
        let res;
        if (debouncedQuery) {
          const searchType: 'all' | MediaKind =
            mode === 'movies' ? 'movie' : mode === 'series' ? 'tv' : mode === 'anime' ? 'anime' : discoverType;
          res = await fetchSearch(
            { query: debouncedQuery, type: searchType, genre: selectedGenre || undefined, page: targetPage },
            signal
          );
        } else if (mode === 'discover') {
          res = await fetchDiscover(
            {
              type: discoverType,
              genre: selectedGenre || undefined,
              sort,
              year: year.length === 4 ? year : undefined,
              minRating,
              page: targetPage,
            },
            signal
          );
        } else {
          res = await fetchCatalog(
            { kind: mode, category, genre: selectedGenre || undefined, sort, page: targetPage },
            signal
          );
        }

        if (signal?.aborted) return;
        setItems((prev) => {
          if (!append) return res.results;
          const seen = new Set(prev.map((i) => makeMediaKey(i.kind, i.tmdbId)));
          return [...prev, ...res.results.filter((i) => !seen.has(makeMediaKey(i.kind, i.tmdbId)))];
        });
        setPage(res.page);
        setTotalPages(res.totalPages);
      } catch (err) {
        if (signal?.aborted) return;
        if (err instanceof ApiError && err.code === 'TMDB_NOT_CONFIGURED') {
          setNotConfigured(true);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load titles.');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [mode, category, discoverType, selectedGenre, sort, year, minRating, debouncedQuery]
  );

  useEffect(() => {
    const controller = new AbortController();
    loadPage(1, false, controller.signal);
    return () => controller.abort();
  }, [loadPage]);

  const hasActiveFilters = Boolean(selectedGenre || year || minRating > 0 || sort !== 'popularity' || searchInput.trim());

  const handleResetFilters = () => {
    setSelectedGenre('');
    setSort('popularity');
    setYear('');
    setMinRating(0);
    setSearchInput('');
    setDebouncedQuery('');
  };

  const copy = MODE_COPY[mode];

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-10 pb-12 animate-lumora-enter">
      <header className="border-b border-edge/70 pb-6 mb-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold text-ivory tracking-[-0.025em] leading-tight">
              {copy.title}
            </h1>
            <p className="text-[14px] text-silver mt-1.5 max-w-xl">{copy.description}</p>
          </div>

          <div className="relative w-full md:w-80 shrink-0">
            <Search
              className="w-4 h-4 text-silver absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              strokeWidth={1.7}
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={`Search ${copy.title.toLowerCase()}…`}
              aria-label={`Search ${copy.title}`}
              className="w-full h-10 pl-10 pr-3 rounded-lg bg-surface border border-edge text-[13px] text-ivory placeholder:text-silver/70 focus:border-champagne focus:outline-none transition-colors"
            />
          </div>
        </div>
      </header>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-8">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-surface border border-edge/80 w-fit" role="tablist" aria-label="Catalog tabs">
          {mode === 'discover'
            ? (
                [
                  { id: 'movie', label: 'Movies' },
                  { id: 'tv', label: 'TV Series' },
                  { id: 'anime', label: 'Anime' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={discoverType === tab.id}
                  onClick={() => {
                    setDiscoverType(tab.id);
                    setSelectedGenre('');
                  }}
                  className={`px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    discoverType === tab.id
                      ? 'bg-champagne text-canvas font-semibold'
                      : 'text-silver hover:text-ivory'
                  }`}
                >
                  {tab.label}
                </button>
              ))
            : CATEGORY_TABS[mode].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={category === tab.id}
                  onClick={() => setCategory(tab.id)}
                  className={`px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    category === tab.id
                      ? 'bg-champagne text-canvas font-semibold'
                      : 'text-silver hover:text-ivory'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            aria-label="Filter by genre"
            className="h-9 px-3 rounded-lg bg-surface border border-edge text-[13px] text-ivory focus:border-champagne focus:outline-none cursor-pointer"
          >
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort results"
            className="h-9 px-3 rounded-lg bg-surface border border-edge text-[13px] text-ivory focus:border-champagne focus:outline-none cursor-pointer"
          >
            <option value="popularity">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Newest First</option>
            <option value="title">Title A–Z</option>
          </select>

          {mode === 'discover' && (
            <>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                placeholder="Year"
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                aria-label="Release year"
                className="h-9 w-24 px-3 rounded-lg bg-surface border border-edge text-[13px] text-ivory placeholder:text-silver/70 focus:border-champagne focus:outline-none tabular-nums"
              />
              <select
                value={String(minRating)}
                onChange={(e) => setMinRating(Number(e.target.value))}
                aria-label="Minimum rating"
                className="h-9 px-3 rounded-lg bg-surface border border-edge text-[13px] text-ivory focus:border-champagne focus:outline-none cursor-pointer tabular-nums"
              >
                <option value="0">Any Rating</option>
                <option value="6">6.0+</option>
                <option value="7">7.0+</option>
                <option value="8">8.0+</option>
                <option value="8.5">8.5+</option>
              </select>
            </>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-[12px] font-medium text-silver hover:text-ivory border border-edge hover:border-champagne/60 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* States */}
      {notConfigured ? (
        <SetupNotice onOpenPreferences={onOpenPreferences} />
      ) : loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-7">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] rounded-lg bg-surface animate-pulse" />
              <div className="h-3.5 w-3/4 rounded bg-elevated animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-surface animate-pulse" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-edge bg-surface p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <LumoraLogo showWordmark={false} size="sm" tone="light" className="shrink-0 opacity-90" />
            <p className="text-[14px] text-silver">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => loadPage(1, false)}
            className="px-6 py-2.5 rounded-lg text-[13px] bg-champagne text-canvas font-semibold hover:bg-champagne-hover transition-colors cursor-pointer shrink-0"
          >
            Try Again
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-edge bg-surface p-12 text-center flex flex-col items-center">
          <LumoraLogo showWordmark={false} size="md" tone="light" className="mb-4 opacity-85" />
          <h2 className="text-xl font-semibold text-ivory">No matching titles</h2>
          <p className="text-[14px] text-silver mt-2">
            Try clearing a filter or searching with another title.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-5 px-5 py-2 rounded-lg text-[13px] font-semibold bg-champagne text-canvas hover:bg-champagne-hover transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8">
            {items.map((item) => (
              <MediaCard
                key={makeMediaKey(item.kind, item.tmdbId)}
                item={item}
                imageQuality={imageQuality}
                isSaved={savedKeys.has(makeMediaKey(item.kind, item.tmdbId))}
                onOpen={onOpenItem}
                onToggleSave={onToggleSave}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="mt-12 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadPage(page + 1, true)}
                className="inline-flex items-center gap-2.5 px-7 py-2.5 rounded-lg border border-edge bg-surface text-[13px] font-medium text-ivory hover:bg-elevated hover:border-champagne/60 disabled:opacity-55 transition-colors cursor-pointer"
              >
                {loadingMore && <Loader2 className="w-4 h-4 animate-spin text-champagne" />}
                {loadingMore ? 'Loading…' : `Load More (Page ${page + 1} of ${totalPages})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
