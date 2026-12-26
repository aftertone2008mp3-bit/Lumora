import { KeyRound } from 'lucide-react';
import { LumoraLogo } from './LumoraLogo.tsx';

interface SetupNoticeProps {
  compact?: boolean;
  onOpenPreferences?: () => void;
}

export function SetupNotice({ compact = false, onOpenPreferences }: SetupNoticeProps) {
  return (
    <div
      className={`rounded-xl bg-surface border border-edge ${compact ? 'p-6' : 'p-8 sm:p-10'}`}
      role="status"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3 mb-3">
            <LumoraLogo showWordmark={false} size="sm" tone="light" className="opacity-90" />
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-silver">
              <KeyRound className="w-3.5 h-3.5 text-champagne" strokeWidth={1.7} aria-hidden="true" />
              Server configuration needed
            </span>
          </div>
          <h3 className="text-2xl sm:text-[26px] font-semibold text-ivory leading-snug text-balance">
            Connect metadata to load movies, TV series, and anime.
          </h3>
          <p className="text-[14px] text-silver leading-[1.6] mt-2 max-w-[60ch]">
            LUMORA routes all catalog requests through its backend server so API credentials remain private. Add your
            metadata API key in the server environment secrets and refresh the page.
          </p>
        </div>

        {onOpenPreferences && (
          <button
            type="button"
            onClick={onOpenPreferences}
            className="px-6 py-2.5 rounded-lg text-[13px] font-semibold bg-champagne text-canvas hover:bg-champagne-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Check Connection
          </button>
        )}
      </div>
    </div>
  );
}
