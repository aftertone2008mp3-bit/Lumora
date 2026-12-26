import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MediaCard } from './MediaCard.tsx';
import type { MediaSummary } from '../types.ts';
import { makeMediaKey } from '../lib/storage.ts';

interface MediaShelfProps {
  title: string;
  items: MediaSummary[];
  savedKeys: Set<string>;
  imageQuality: 'standard' | 'saver';
  onOpenItem: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  onViewAll?: () => void;
  variant?: 'poster' | 'landscape';
}

export function MediaShelf({
  title,
  items,
  savedKeys,
  imageQuality,
  onOpenItem,
  onToggleSave,
  onViewAll,
  variant = 'poster',
}: MediaShelfProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  if (items.length === 0) return null;

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.8, 320), behavior: 'smooth' });
  };

  const cardWidth =
    variant === 'landscape'
      ? 'w-[272px] sm:w-[310px] lg:w-[330px]'
      : 'w-[152px] sm:w-[178px] lg:w-[192px]';

  return (
    <section className="max-w-[1440px] mx-auto px-5 md:px-10">
      <div className="flex items-center justify-between gap-4 mb-4">
        <h2 className="text-[19px] sm:text-[21px] font-semibold text-ivory tracking-[-0.02em] leading-snug truncate">
          {title}
        </h2>

        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-[13px] font-medium text-silver hover:text-champagne transition-colors whitespace-nowrap shrink-0 mr-1 cursor-pointer"
            >
              See All
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollBy(-1)}
            className="hidden sm:inline-flex h-8 w-8 rounded-full items-center justify-center bg-surface border border-edge text-silver hover:text-ivory hover:border-champagne/60 transition-colors cursor-pointer"
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(1)}
            className="hidden sm:inline-flex h-8 w-8 rounded-full items-center justify-center bg-surface border border-edge text-silver hover:text-ivory hover:border-champagne/60 transition-colors cursor-pointer"
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      <div ref={scrollerRef} className="shelf-scroll flex gap-3.5 sm:gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
        {items.map((item) => (
          <div key={makeMediaKey(item.kind, item.tmdbId)} className={`${cardWidth} shrink-0 snap-start`}>
            <MediaCard
              item={item}
              variant={variant}
              imageQuality={imageQuality}
              isSaved={savedKeys.has(makeMediaKey(item.kind, item.tmdbId))}
              onOpen={onOpenItem}
              onToggleSave={onToggleSave}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
