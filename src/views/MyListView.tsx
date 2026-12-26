import { useState } from 'react';
import { Clock, Play, Trash2 } from 'lucide-react';
import { LumoraLogo } from '../components/LumoraLogo.tsx';
import { MediaCard } from '../components/MediaCard.tsx';
import { makeMediaKey, optimizeImageUrl } from '../lib/storage.ts';
import type { AppRoute, MediaSummary, RecentlyViewedEntry } from '../types.ts';

interface MyListViewProps {
  watchlist: MediaSummary[];
  recentlyViewed: RecentlyViewedEntry[];
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onResumeRecent: (entry: RecentlyViewedEntry) => void;
  onRemoveRecent: (key: string) => void;
  onClearRecent: () => void;
  onNavigate: (route: AppRoute) => void;
}

function formatRelative(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function MyListView({
  watchlist,
  recentlyViewed,
  savedKeys,
  imageQuality,
  onOpenItem,
  onToggleSave,
  onResumeRecent,
  onRemoveRecent,
  onClearRecent,
  onNavigate,
}: MyListViewProps) {
  const [filter, setFilter] = useState<'all' | 'movie' | 'tv' | 'anime'>('all');

  const filteredWatchlist =
    filter === 'all' ? watchlist : watchlist.filter((item) => item.kind === filter);

  return (
    <div className="max-w-[1440px] mx-auto px-5 md:px-10 pt-24 lg:pt-12 pb-16 animate-lumora-enter space-y-14">
      <header className="border-b border-edge/70 pb-6">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ivory">
          Library
        </h1>
        <p className="text-[14px] text-silver mt-2 max-w-xl leading-relaxed">
          Your saved watchlist and continue watching history stored in this browser.
        </p>
      </header>

      {/* Saved Watchlist */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ivory">
            My Watchlist
          </h2>
          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-surface border border-edge/80"
            role="tablist"
            aria-label="Filter saved titles"
          >
            {(
              [
                { id: 'all', label: `All (${watchlist.length})` },
                { id: 'movie', label: 'Movies' },
                { id: 'tv', label: 'TV Series' },
                { id: 'anime', label: 'Anime' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  filter === tab.id
                    ? 'bg-champagne text-canvas font-semibold'
                    : 'text-silver hover:text-ivory'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredWatchlist.length === 0 ? (
          <div className="rounded-xl border border-edge bg-surface p-12 text-center flex flex-col items-center">
            <LumoraLogo showWordmark={false} size="md" tone="light" className="mb-4 opacity-85" />
            <h3 className="font-display text-xl font-semibold text-ivory">Your watchlist is empty</h3>
            <p className="text-[14px] text-silver mt-2 max-w-md mx-auto">
              Save movies, TV series, or anime while browsing to keep them ready here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'discover' })}
              className="mt-6 px-6 py-2.5 rounded-lg text-[13px] bg-champagne text-canvas font-semibold hover:bg-champagne-hover transition-colors cursor-pointer"
            >
              Browse Discover
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-5 gap-y-8">
            {filteredWatchlist.map((item) => (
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
        )}
      </section>

      {/* Continue Watching (Honest local selection pointers, zero fabricated progress bars) */}
      <section>
        <div className="flex items-end justify-between gap-4 border-b border-edge/70 pb-3 mb-6">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-ivory">
              Continue Watching
            </h2>
            <p className="text-[13px] text-silver mt-1">
              Recently opened titles and last selected episodes in this browser.
            </p>
          </div>
          {recentlyViewed.length > 0 && (
            <button
              type="button"
              onClick={onClearRecent}
              className="text-[12px] font-medium text-silver hover:text-champagne transition-colors cursor-pointer whitespace-nowrap"
            >
              Clear History
            </button>
          )}
        </div>

        {recentlyViewed.length === 0 ? (
          <div className="rounded-xl border border-edge bg-surface p-8 text-[14px] text-silver">
            Titles you open or play will appear here for quick return.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentlyViewed.map((entry) => {
              const imgUrl = optimizeImageUrl(entry.backdropUrl || entry.posterUrl, imageQuality);
              return (
                <article
                  key={entry.key}
                  className="flex gap-4 p-3 rounded-xl bg-surface border border-edge hover:border-champagne/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onResumeRecent(entry)}
                    className="w-28 aspect-[16/10] shrink-0 overflow-hidden rounded-lg bg-elevated cursor-pointer"
                    aria-label={`Open ${entry.title}`}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={entry.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] text-silver">
                        No Art
                      </div>
                    )}
                  </button>

                  <div className="flex flex-col justify-between min-w-0 flex-1">
                    <div>
                      <button
                        type="button"
                        onClick={() => onResumeRecent(entry)}
                        className="text-left text-[14px] font-medium text-ivory hover:text-champagne truncate w-full cursor-pointer transition-colors"
                      >
                        {entry.title}
                      </button>
                      <p className="text-[12px] text-silver tabular-nums mt-0.5">
                        {entry.kind === 'tv' && `S${entry.seasonNumber ?? 1} · E${entry.episodeNumber ?? 1}`}
                        {entry.kind === 'anime' &&
                          `Episode ${entry.episodeNumber ?? 1} · ${(entry.audioMode ?? 'sub').toUpperCase()}`}
                        {entry.kind === 'movie' && `Movie${entry.releaseYear ? ` · ${entry.releaseYear}` : ''}`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                      <span className="inline-flex items-center gap-1 text-[11px] text-silver">
                        <Clock className="w-3 h-3" strokeWidth={1.6} />
                        {formatRelative(entry.viewedAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onResumeRecent(entry)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-md text-[11px] bg-champagne text-canvas font-semibold hover:bg-champagne-hover transition-colors cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          Resume
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveRecent(entry.key)}
                          className="h-6 w-6 inline-flex items-center justify-center rounded-md text-silver hover:text-ivory cursor-pointer"
                          aria-label={`Remove ${entry.title} from history`}
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
