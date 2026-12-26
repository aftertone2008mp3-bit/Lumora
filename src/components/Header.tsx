import { useEffect, useState } from 'react';
import {
  Bookmark,
  Compass,
  Download,
  Film,
  Home,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tv,
  X,
} from 'lucide-react';
import { LumoraLogo } from './LumoraLogo.tsx';
import type { PWAInstallState } from '../hooks/usePWAInstall.ts';
import type { AppRoute } from '../types.ts';

interface HeaderProps {
  route: AppRoute;
  watchlistCount: number;
  pwa: PWAInstallState;
  onNavigate: (route: AppRoute) => void;
  onOpenPreferences: () => void;
  onOpenIOSGuide: () => void;
  onInstalledToast: () => void;
}

const SIDEBAR_ITEMS: Array<{
  label: string;
  route: AppRoute;
  match: AppRoute['page'][];
  icon: typeof Home;
}> = [
  { label: 'Home', route: { page: 'home' }, match: ['home'], icon: Home },
  { label: 'Discover', route: { page: 'discover' }, match: ['discover'], icon: Compass },
  { label: 'Movies', route: { page: 'movies' }, match: ['movies'], icon: Film },
  { label: 'TV Series', route: { page: 'series' }, match: ['series'], icon: Tv },
  { label: 'Anime', route: { page: 'anime' }, match: ['anime'], icon: Sparkles },
  { label: 'Search', route: { page: 'search' }, match: ['search'], icon: Search },
  { label: 'Library', route: { page: 'mylist' }, match: ['mylist'], icon: Bookmark },
];

const MORE_MENU_ITEMS: Array<{
  label: string;
  route: AppRoute;
  match: AppRoute['page'][];
  icon: typeof Film;
}> = [
  { label: 'Movies', route: { page: 'movies' }, match: ['movies'], icon: Film },
  { label: 'TV Series', route: { page: 'series' }, match: ['series'], icon: Tv },
  { label: 'Anime', route: { page: 'anime' }, match: ['anime'], icon: Sparkles },
  { label: 'Search', route: { page: 'search' }, match: ['search'], icon: Search },
];

export function Header({
  route,
  watchlistCount,
  pwa,
  onNavigate,
  onOpenPreferences,
  onOpenIOSGuide,
  onInstalledToast,
}: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const showInstallOption = !pwa.isInstalled && (pwa.isInstallable || pwa.isIOS);

  const handleInstallAction = async () => {
    setMoreOpen(false);
    if (pwa.isInstallable) {
      const accepted = await pwa.install();
      if (accepted) onInstalledToast();
    } else if (pwa.isIOS) {
      onOpenIOSGuide();
    }
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [route]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreOpen]);

  const handleNav = (next: AppRoute) => {
    setMoreOpen(false);
    onNavigate(next);
  };

  const isMoreRouteActive =
    route.page === 'movies' ||
    route.page === 'series' ||
    route.page === 'anime' ||
    route.page === 'search';

  const isHomeActive = route.page === 'home';
  const isDiscoverActive = route.page === 'discover';
  const isLibraryActive = route.page === 'mylist';
  const isMoreActive = moreOpen || isMoreRouteActive;

  return (
    <>
      {/* Desktop: fixed 76px icon rail */}
      <aside
        className="hidden lg:flex fixed left-0 top-0 bottom-0 z-40 w-[76px] flex-col items-center justify-between py-6 bg-canvas border-r border-edge/70"
        aria-label="Primary sidebar navigation"
      >
        <button
          type="button"
          onClick={() => handleNav({ page: 'home' })}
          className="cursor-pointer p-1.5 rounded-full hover:bg-elevated transition-colors"
          aria-label="LUMORA Home"
          title="LUMORA"
        >
          <LumoraLogo showWordmark={false} size="md" tone="light" animated />
        </button>

        <nav className="flex flex-col items-center gap-2">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.match.includes(route.page);
            return (
              <button
                key={item.label}
                type="button"
                onClick={() => handleNav(item.route)}
                aria-label={item.label === 'Library' ? `Library (${watchlistCount} saved)` : item.label}
                aria-current={active ? 'page' : undefined}
                className={`group relative w-11 h-11 rounded-full inline-flex items-center justify-center transition-colors duration-150 cursor-pointer border ${
                  active
                    ? 'bg-elevated border-champagne/60 text-champagne'
                    : 'bg-transparent border-transparent text-silver hover:text-ivory hover:bg-surface'
                }`}
              >
                <Icon
                  className="w-[18px] h-[18px]"
                  strokeWidth={active ? 2 : 1.6}
                  fill={item.label === 'Library' && active ? 'currentColor' : 'none'}
                />
                {item.label === 'Library' && watchlistCount > 0 && !active && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-champagne" aria-hidden="true" />
                )}
                <span className="pointer-events-none absolute left-[54px] px-3 py-1.5 rounded-lg bg-elevated border border-edge text-[12px] font-medium text-ivory whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-2">
          {showInstallOption && (
            <button
              type="button"
              onClick={handleInstallAction}
              aria-label="Install LUMORA"
              className="group relative w-11 h-11 rounded-full inline-flex items-center justify-center text-champagne hover:bg-surface transition-colors cursor-pointer"
            >
              <Download className="w-[18px] h-[18px]" strokeWidth={1.6} />
              <span className="pointer-events-none absolute left-[54px] px-3 py-1.5 rounded-lg bg-elevated border border-edge text-[12px] font-medium text-ivory whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150">
                Install App
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPreferences}
            aria-label="Preferences"
            className="group relative w-11 h-11 rounded-full inline-flex items-center justify-center text-silver hover:text-ivory hover:bg-surface transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-[18px] h-[18px]" strokeWidth={1.6} />
            <span className="pointer-events-none absolute left-[54px] px-3 py-1.5 rounded-lg bg-elevated border border-edge text-[12px] font-medium text-ivory whitespace-nowrap opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150">
              Preferences
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile & Tablet (< lg): Clean top bar (brand + utilities only) */}
      <header
        className={`lg:hidden fixed top-0 inset-x-0 z-40 lumora-safe-top transition-colors duration-200 ${
          scrolled || route.page === 'player'
            ? 'bg-canvas border-b border-edge/70'
            : 'bg-gradient-to-b from-canvas/95 via-canvas/55 to-transparent border-b border-transparent'
        }`}
      >
        <div className="px-4 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className="cursor-pointer whitespace-nowrap shrink-0 py-1"
            aria-label="LUMORA Home"
          >
            <LumoraLogo size="sm" tone="light" animated />
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNav({ page: 'search' })}
              className={`h-9 w-9 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
                route.page === 'search'
                  ? 'bg-elevated border-champagne/60 text-champagne'
                  : 'bg-surface/90 border-edge text-silver hover:text-ivory hover:border-edge'
              }`}
              aria-label="Search titles"
            >
              <Search className="w-4 h-4" strokeWidth={1.7} />
            </button>

            <button
              type="button"
              onClick={() => handleNav({ page: 'mylist' })}
              className={`relative h-9 w-9 rounded-full inline-flex items-center justify-center border transition-colors cursor-pointer ${
                route.page === 'mylist'
                  ? 'bg-elevated border-champagne/60 text-champagne'
                  : 'bg-surface/90 border-edge text-silver hover:text-ivory hover:border-edge'
              }`}
              aria-label={`Library (${watchlistCount} saved)`}
            >
              <Bookmark
                className="w-4 h-4"
                strokeWidth={1.7}
                fill={route.page === 'mylist' ? 'currentColor' : 'none'}
              />
              {watchlistCount > 0 && route.page !== 'mylist' && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-champagne text-[9px] font-semibold text-canvas flex items-center justify-center tabular-nums">
                  {watchlistCount > 9 ? '9+' : watchlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPreferences}
              className="h-9 w-9 rounded-full inline-flex items-center justify-center bg-surface/90 border border-edge text-silver hover:text-ivory transition-colors cursor-pointer"
              aria-label="Preferences"
            >
              <SlidersHorizontal className="w-4 h-4" strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label="More options">
          <button
            type="button"
            aria-label="Close more menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-canvas/80 cursor-pointer"
          />
          <div className="fixed left-0 right-0 bottom-[calc(60px+env(safe-area-inset-bottom,0px))] bg-surface border-t border-edge px-4 pt-4 pb-3 animate-lumora-enter">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-edge/70">
              <LumoraLogo size="xs" tone="light" />
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="h-8 w-8 rounded-full inline-flex items-center justify-center text-silver hover:text-ivory transition-colors cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" strokeWidth={1.7} />
              </button>
            </div>

            <nav className="grid grid-cols-1 divide-y divide-edge/50" aria-label="More navigation">
              {MORE_MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.match.includes(route.page);
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center gap-3.5 py-3 px-2 text-left text-[14px] transition-colors cursor-pointer ${
                      active ? 'text-champagne font-medium' : 'text-silver hover:text-ivory'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 1.9 : 1.5} />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {showInstallOption && (
                <button
                  type="button"
                  onClick={handleInstallAction}
                  className="w-full flex items-center gap-3.5 py-3 px-2 text-left text-[14px] text-champagne font-medium hover:bg-elevated/60 transition-colors cursor-pointer"
                >
                  <Download className="w-[18px] h-[18px] shrink-0" strokeWidth={1.7} />
                  <span>Install LUMORA</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenPreferences();
                }}
                className="w-full flex items-center gap-3.5 py-3 px-2 text-left text-[14px] text-silver hover:text-ivory transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-[18px] h-[18px] shrink-0" strokeWidth={1.5} />
                <span>Preferences</span>
              </button>
            </nav>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (< lg only): Home · Discover · Library · More */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 w-full bg-canvas border-t border-edge/80 lumora-safe-bottom"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-4 h-[60px] w-full">
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            aria-current={isHomeActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 h-full w-full transition-colors cursor-pointer ${
              isHomeActive ? 'text-champagne' : 'text-silver/75 hover:text-ivory'
            }`}
          >
            <Home className="w-[19px] h-[19px]" strokeWidth={isHomeActive ? 1.9 : 1.5} />
            <span className={`text-[10px] tracking-[0.06em] uppercase leading-none ${isHomeActive ? 'font-medium' : 'font-normal'}`}>
              Home
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav({ page: 'discover' })}
            aria-current={isDiscoverActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-1 h-full w-full transition-colors cursor-pointer ${
              isDiscoverActive ? 'text-champagne' : 'text-silver/75 hover:text-ivory'
            }`}
          >
            <Compass className="w-[19px] h-[19px]" strokeWidth={isDiscoverActive ? 1.9 : 1.5} />
            <span className={`text-[10px] tracking-[0.06em] uppercase leading-none ${isDiscoverActive ? 'font-medium' : 'font-normal'}`}>
              Discover
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav({ page: 'mylist' })}
            aria-current={isLibraryActive ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-1 h-full w-full transition-colors cursor-pointer ${
              isLibraryActive ? 'text-champagne' : 'text-silver/75 hover:text-ivory'
            }`}
          >
            <span className="relative inline-flex">
              <Bookmark className="w-[19px] h-[19px]" strokeWidth={isLibraryActive ? 1.9 : 1.5} />
              {watchlistCount > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute -top-0.5 -right-1 w-1.5 h-1.5 rounded-full ${
                    isLibraryActive ? 'bg-champagne' : 'bg-silver'
                  }`}
                />
              )}
            </span>
            <span className={`text-[10px] tracking-[0.06em] uppercase leading-none ${isLibraryActive ? 'font-medium' : 'font-normal'}`}>
              Library
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            className={`flex flex-col items-center justify-center gap-1 h-full w-full transition-colors cursor-pointer ${
              isMoreActive ? 'text-champagne' : 'text-silver/75 hover:text-ivory'
            }`}
          >
            <LayoutGrid className="w-[19px] h-[19px]" strokeWidth={isMoreActive ? 1.9 : 1.5} />
            <span className={`text-[10px] tracking-[0.06em] uppercase leading-none ${isMoreActive ? 'font-medium' : 'font-normal'}`}>
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
}
