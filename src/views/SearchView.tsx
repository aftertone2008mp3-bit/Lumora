import { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { LumoraLogo } from '../components/LumoraLogo.tsx';
import { MediaCard } from '../components/MediaCard.tsx';
import { SetupNotice } from '../components/SetupNotice.tsx';
import { SEARCH_SUGGESTIONS } from '../data/site.ts';
import { ApiError, fetchGenres, fetchSearch } from '../lib/api.ts';
import { makeMediaKey } from '../lib/storage.ts';
import type { GenreItem, MediaKind, MediaSummary } from '../types.ts';

interface SearchViewProps {
  initialQuery?: string;
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onOpenPreferences: () => void;
}

export function SearchView({
  initialQuery = '',
  savedKeys,
  imageQuality,
  onOpenItem,
  onToggleSave,
  onOpenPreferences,
}: SearchViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [debounced, setDebounced] = useState(initialQuery.trim());
  const [typeFilter, setTypeFilter] = useState<'all' | MediaKind>('all');
  const [genreFilter, setGenreFilter] = useState<string>('');
  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [results, setResults] = useState<MediaSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [notConfigured, setNotConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    fetchGenres(typeFilter === 'tv' || typeFilter === 'anime' ? 'tv' : 'movie', controller.signal)
      .then((res) => setGenres(res.genres))
      .catch(() => {
        if (!controller.signal.aborted) setGenres([]);
      });
    return () => controller.abort();
  }, [typeFilter]);

  useEffect(() => {
    if (!debounced) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setNotConfigured(false);

    fetchSearch(
      { query: debounced, type: typeFilter, genre: genreFilter || undefined, page: 1 },
      controller.signal
    )
      .then((res) => {
        if (!controller.signal.aborted) setResults(res.results);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.code === 'TMDB_NOT_CONFIGURED') {
          setNotConfigured(true);
        } else {
          setError(err instanceof Error ? err.message : 'Search failed.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debounced, typeFilter, genreFilter]);

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-16 animate-lumora-enter">
      <header className="max-w-3xl mb-10">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ivory mb-2">
          Search
        </h1>
        <p className="text-[14px] text-silver mb-6">
          Find movies, TV series, and anime across the live catalog.
        </p>

        <div className="relative">
          <Search
            className="w-5 h-5 text-silver absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.6}
          />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by title, director, or keyword…"
            aria-label="Search movies, series, and anime"
            className="w-full h-13 pl-12 pr-12 rounded-xl bg-surface border border-edge text-[15px] text-ivory placeholder:text-silver/70 focus:border-champagne focus:outline-none transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 h-8 w-8 inline-flex items-center justify-center rounded-lg text-silver hover:text-ivory cursor-pointer"
              aria-label="Clear search query"
            >
              <X className="w-4 h-4" strokeWidth={1.7} />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 mt-5">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface border border-edge/80" role="tablist" aria-label="Content type filter">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'TV Series' },
                { id: 'anime', label: 'Anime' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={typeFilter === tab.id}
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  typeFilter === tab.id
                    ? 'bg-champagne text-canvas font-semibold'
                    : 'text-silver hover:text-ivory'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            aria-label="Filter search by genre"
            className="h-10 px-3.5 rounded-lg bg-surface border border-edge text-[13px] text-ivory focus:border-champagne focus:outline-none cursor-pointer"
          >
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Popular search suggestions when idle */}
      {!debounced && (
        <section className="border-t border-edge/60 pt-8">
          <h2 className="text-[12px] font-medium uppercase tracking-[0.14em] text-silver mb-4">
            Popular Searches
          </h2>
          <div className="flex flex-wrap gap-2.5">
            {SEARCH_SUGGESTIONS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setQuery(term)}
                className="px-4 py-2 rounded-lg text-[13px] bg-surface border border-edge text-ivory/85 hover:border-champagne/60 hover:text-champagne transition-colors cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </section>
      )}

      {notConfigured ? (
        <SetupNotice onOpenPreferences={onOpenPreferences} />
      ) : loading ? (
        <div className="flex items-center gap-3 text-[14px] text-silver py-12">
          <Loader2 className="w-4 h-4 animate-spin text-champagne" />
          Searching catalog…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-edge bg-surface p-6 flex items-center gap-4 text-[14px] text-silver">
          <LumoraLogo showWordmark={false} size="sm" tone="light" className="shrink-0 opacity-90" />
          <span>{error}</span>
        </div>
      ) : debounced && results.length === 0 ? (
        <div className="rounded-xl border border-edge bg-surface p-12 text-center flex flex-col items-center">
          <LumoraLogo showWordmark={false} size="md" tone="light" className="mb-4 opacity-85" />
          <h2 className="font-display text-xl font-semibold text-ivory">No results for “{debounced}”</h2>
          <p className="text-[14px] text-silver mt-2">
            Try switching the content filter to All or searching with another title.
          </p>
        </div>
      ) : (
        results.length > 0 && (
          <section>
            <p className="text-[12px] text-silver tabular-nums mb-5">
              {results.length} {results.length === 1 ? 'result' : 'results'} for “{debounced}”
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-8">
              {results.map((item) => (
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
          </section>
        )
      )}
    </div>
  );
}
