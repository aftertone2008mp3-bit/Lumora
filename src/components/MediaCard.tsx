import { useState } from 'react';
import { Bookmark, Check, Film } from 'lucide-react';
import type { MediaSummary } from '../types.ts';
import { optimizeImageUrl } from '../lib/storage.ts';

interface MediaCardProps {
  item: MediaSummary;
  isSaved: boolean;
  imageQuality: 'standard' | 'saver';
  onOpen: (item: MediaSummary) => void;
  onToggleSave: (item: MediaSummary) => void;
  variant?: 'poster' | 'landscape';
}

function kindLabel(kind: MediaSummary['kind']): string {
  if (kind === 'tv') return 'Series';
  if (kind === 'anime') return 'Anime';
  return 'Movie';
}

export function MediaCard({
  item,
  isSaved,
  imageQuality,
  onOpen,
  onToggleSave,
  variant = 'poster',
}: MediaCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const rawUrl = variant === 'landscape' ? item.backdropUrl || item.posterUrl : item.posterUrl || item.backdropUrl;
  const imgUrl = optimizeImageUrl(rawUrl, imageQuality);
  const aspectClass = variant === 'landscape' ? 'aspect-[16/9]' : 'aspect-[2/3]';

  return (
    <article className="group flex flex-col gap-2.5 h-full">
      <div
        className={`relative w-full ${aspectClass} overflow-hidden rounded-lg bg-surface lumora-card-ring transition-all duration-200`}
      >
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="block w-full h-full cursor-pointer text-left"
          aria-label={`View details for ${item.title}`}
        >
          {imgUrl && !imgFailed ? (
            <img
              src={imgUrl}
              alt={`${item.title} ${kindLabel(item.kind)} artwork`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-surface text-center">
              <Film className="w-6 h-6 text-silver/70 mb-2" strokeWidth={1.5} aria-hidden="true" />
              <span className="text-[13px] font-medium text-ivory/85 leading-snug line-clamp-3">
                {item.title}
              </span>
            </div>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(item);
          }}
          className={`absolute top-2.5 right-2.5 h-9 w-9 rounded-full inline-flex items-center justify-center border transition-all duration-150 cursor-pointer ${
            isSaved
              ? 'bg-champagne border-champagne text-canvas'
              : 'bg-canvas/85 border-edge text-ivory opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-elevated hover:border-champagne/60'
          }`}
          aria-label={isSaved ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
          title={isSaved ? 'In Watchlist' : 'Add to Watchlist'}
        >
          {isSaved ? <Check className="w-4 h-4" strokeWidth={2.2} /> : <Bookmark className="w-4 h-4" strokeWidth={1.7} />}
        </button>
      </div>

      <div className="flex flex-col gap-0.5 min-w-0">
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="text-left text-[14px] font-medium tracking-[-0.01em] text-ivory group-hover:text-champagne transition-colors truncate cursor-pointer"
        >
          {item.title}
        </button>
        <div className="flex items-center gap-1.5 text-[12px] text-silver tabular-nums truncate">
          <span>{kindLabel(item.kind)}</span>
          {item.releaseYear && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.releaseYear}</span>
            </>
          )}
          {item.rating !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-ivory/90">{item.rating.toFixed(1)}</span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
