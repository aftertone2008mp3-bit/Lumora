import { LumoraLogo } from './LumoraLogo.tsx';
import type { LegalDocument } from '../data/site.ts';
import type { AppRoute } from '../types.ts';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
  onOpenLegal: (docId: LegalDocument['id']) => void;
}

export function Footer({ onNavigate, onOpenLegal }: FooterProps) {
  return (
    <footer className="mt-20 border-t border-edge/70 bg-canvas">
      <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-edge/60">
          <div className="md:col-span-5">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className="cursor-pointer mb-3 inline-block"
              aria-label="LUMORA Home"
            >
              <LumoraLogo size="md" tone="light" />
            </button>
            <p className="text-[14px] text-silver leading-[1.6] max-w-sm">
              Discover and stream movies, TV series, and anime with personal watchlists and clean playback.
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-silver/80 mb-3.5">Browse</h3>
            <ul className="space-y-2.5 text-[14px]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'discover' })}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Discover
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'movies' })}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Movies
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'series' })}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  TV Series
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'anime' })}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Anime
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'mylist' })}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Library
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-[12px] font-medium uppercase tracking-[0.1em] text-silver/80 mb-3.5">Information</h3>
            <ul className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-[14px]">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('about')}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  About
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('contact')}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Contact
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Privacy
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  Terms
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('dmca')}
                  className="text-ivory/80 hover:text-champagne transition-colors cursor-pointer"
                >
                  DMCA
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[13px] text-silver">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-ivory font-medium">LUMORA</span>
            <span aria-hidden="true">·</span>
            <span>Built by K Chakraborty 012009</span>
          </p>
          <span>Metadata via TMDB &amp; AniList / Jikan</span>
        </div>
      </div>
    </footer>
  );
}
