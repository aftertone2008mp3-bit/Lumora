import { useEffect } from 'react';
import { X } from 'lucide-react';

interface TrailerModalProps {
  open: boolean;
  title: string;
  youtubeKey: string | null;
  onClose: () => void;
}

const VALID_YOUTUBE_KEY = /^[A-Za-z0-9_-]{6,20}$/;

export function TrailerModal({ open, title, youtubeKey, onClose }: TrailerModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !youtubeKey || !VALID_YOUTUBE_KEY.test(youtubeKey)) return null;

  const embedSrc = `https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&rel=0&modestbranding=1`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-canvas/90"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} trailer preview`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-surface border border-edge rounded-xl overflow-hidden animate-lumora-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-edge/70">
          <h2 className="text-[15px] font-semibold text-ivory truncate">
            {title} — Trailer
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full inline-flex items-center justify-center text-silver hover:text-ivory hover:bg-elevated transition-colors cursor-pointer shrink-0"
            aria-label="Close trailer"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="aspect-video w-full bg-black">
          <iframe
            src={embedSrc}
            title={`${title} official trailer`}
            width="100%"
            height="100%"
            frameBorder="0"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="w-full h-full border-0"
          />
        </div>
      </div>
    </div>
  );
}
