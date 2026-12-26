import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Header } from './components/Header.tsx';
import { Footer } from './components/Footer.tsx';
import { LegalModal } from './components/LegalModal.tsx';
import { LumoraLogo } from './components/LumoraLogo.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { IOSInstallGuideModal, PWAInstallPromptBar } from './components/PWAInstallButton.tsx';
import { PreferencesDrawer } from './components/PreferencesDrawer.tsx';
import { usePWAInstall } from './hooks/usePWAInstall.ts';
import { fetchHome, fetchServerStatus } from './lib/api.ts';
import {
  clearAllLocalData,
  clearRecentlyViewed,
  loadPreferences,
  loadRecentlyViewed,
  loadWatchlist,
  makeMediaKey,
  recordRecentlyViewed,
  removeRecentlyViewed,
  savePreferences,
  toggleWatchlistItem,
} from './lib/storage.ts';
import type { LegalDocument } from './data/site.ts';
import type {
  AnimeAudioMode,
  AppRoute,
  HomePayload,
  MediaDetail,
  MediaKind,
  MediaSummary,
  RecentlyViewedEntry,
  ServerStatus,
  UserPreferences,
} from './types.ts';

// Lazy-loaded views for code splitting & faster mid-range Android startup
const HomeView = lazy(() => import('./views/HomeView.tsx').then((m) => ({ default: m.HomeView })));
const CatalogView = lazy(() => import('./views/CatalogView.tsx').then((m) => ({ default: m.CatalogView })));
const DetailView = lazy(() => import('./views/DetailView.tsx').then((m) => ({ default: m.DetailView })));
const PlayerView = lazy(() => import('./views/PlayerView.tsx').then((m) => ({ default: m.PlayerView })));
const SearchView = lazy(() => import('./views/SearchView.tsx').then((m) => ({ default: m.SearchView })));
const MyListView = lazy(() => import('./views/MyListView.tsx').then((m) => ({ default: m.MyListView })));

class ViewErrorBoundary extends Component<{ children: ReactNode; onReset: () => void }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-xl mx-auto px-6 pt-36 pb-20 text-center flex flex-col items-center">
          <LumoraLogo showWordmark={false} size="lg" tone="light" className="mb-5 opacity-90" />
          <h1 className="font-display text-3xl font-semibold text-ivory">Something interrupted this view</h1>
          <p className="text-[14px] text-silver mt-2">
            Return home to continue browsing LUMORA.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
            className="mt-6 px-6 py-2.5 rounded-lg text-[13px] font-semibold bg-champagne text-canvas hover:bg-champagne-hover transition-colors cursor-pointer"
          >
            Return Home
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function parseRouteFromHash(): AppRoute {
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw || raw === '/') return { page: 'home' };

  const [pathPart, queryPart = ''] = raw.split('?');
  const segments = pathPart.split('/').filter(Boolean);
  const qs = new URLSearchParams(queryPart);

  switch (segments[0]) {
    case 'movies':
      return { page: 'movies' };
    case 'series':
      return { page: 'series' };
    case 'anime':
      return { page: 'anime' };
    case 'discover':
      return { page: 'discover' };
    case 'search':
      return { page: 'search', initialQuery: qs.get('q') || undefined };
    case 'mylist':
      return { page: 'mylist' };
    case 'title': {
      const kind = segments[1] as MediaKind;
      const tmdbId = Number(segments[2]);
      if ((kind === 'movie' || kind === 'tv' || kind === 'anime') && Number.isSafeInteger(tmdbId) && tmdbId > 0) {
        return { page: 'detail', kind, tmdbId };
      }
      return { page: 'home' };
    }
    case 'watch': {
      const kind = segments[1] as MediaKind;
      const tmdbId = Number(segments[2]);
      if ((kind === 'movie' || kind === 'tv' || kind === 'anime') && Number.isSafeInteger(tmdbId) && tmdbId > 0) {
        const season = Number(qs.get('season')) || 1;
        const episode = Number(qs.get('ep')) || 1;
        const audio: AnimeAudioMode = qs.get('audio') === 'dub' ? 'dub' : 'sub';
        const rawMal = Number(qs.get('mal'));
        const malId = Number.isSafeInteger(rawMal) && rawMal > 0 ? rawMal : null;
        return { page: 'player', kind, tmdbId, season, episode, audio, malId };
      }
      return { page: 'home' };
    }
    default:
      return { page: 'home' };
  }
}

function serializeRouteToHash(route: AppRoute): string {
  switch (route.page) {
    case 'home':
      return '#/';
    case 'movies':
      return '#/movies';
    case 'series':
      return '#/series';
    case 'anime':
      return '#/anime';
    case 'discover':
      return '#/discover';
    case 'search':
      return route.initialQuery ? `#/search?q=${encodeURIComponent(route.initialQuery)}` : '#/search';
    case 'mylist':
      return '#/mylist';
    case 'detail':
      return `#/title/${route.kind}/${route.tmdbId}`;
    case 'player': {
      const qs = new URLSearchParams();
      if (route.kind === 'tv') {
        qs.set('season', String(route.season ?? 1));
        qs.set('ep', String(route.episode ?? 1));
      } else if (route.kind === 'anime') {
        qs.set('ep', String(route.episode ?? 1));
        qs.set('audio', route.audio ?? 'sub');
        if (route.malId) qs.set('mal', String(route.malId));
      }
      const queryStr = qs.toString();
      return `#/watch/${route.kind}/${route.tmdbId}${queryStr ? `?${queryStr}` : ''}`;
    }
  }
}

function RouteFallback() {
  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center gap-4 pt-24" role="status" aria-label="Loading view">
      <LumoraLogo showWordmark={false} size="lg" tone="light" animated />
      <span className="font-sans text-[11px] uppercase tracking-[0.3em] text-silver">LUMORA</span>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromHash());
  const [homeData, setHomeData] = useState<HomePayload | null>(null);
  const [homeLoading, setHomeLoading] = useState(true);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);

  const [watchlist, setWatchlist] = useState<MediaSummary[]>(() => loadWatchlist());
  const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedEntry[]>(() => loadRecentlyViewed());
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());

  const pwa = usePWAInstall();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [legalDocId, setLegalDocId] = useState<LegalDocument['id'] | null>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  // Apply reduced motion preference class to root element
  useEffect(() => {
    document.documentElement.classList.toggle('lumora-reduced-motion', preferences.reducedMotion);
  }, [preferences.reducedMotion]);

  // Keep state synchronized with browser back/forward navigation
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseRouteFromHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const loadHomeData = useCallback(async () => {
    setHomeLoading(true);
    setHomeError(null);
    try {
      const [statusRes, homeRes] = await Promise.all([fetchServerStatus(), fetchHome()]);
      setServerStatus(statusRes);
      setHomeData(homeRes);
    } catch (err) {
      setHomeError(err instanceof Error ? err.message : 'Unable to reach LUMORA backend service.');
    } finally {
      setHomeLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = serializeRouteToHash(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const updatePlayerUrlSilently = useCallback(
    (nextParams: { season?: number; episode?: number; audio?: AnimeAudioMode; malId?: number | null }) => {
      setRoute((prev) => {
        if (prev.page !== 'player') return prev;
        const updated: AppRoute = { ...prev, ...nextParams };
        const hash = serializeRouteToHash(updated);
        window.history.replaceState(null, '', hash);
        return updated;
      });
    },
    []
  );

  const savedKeys = useMemo(
    () => new Set(watchlist.map((item) => makeMediaKey(item.kind, item.tmdbId))),
    [watchlist]
  );

  const handleToggleSave = useCallback(
    (item: MediaSummary) => {
      setWatchlist((prev) => {
        const { list, added } = toggleWatchlistItem(prev, item);
        showToast(added ? `Saved “${item.title}” to My List` : `Removed “${item.title}” from My List`);
        return list;
      });
    },
    [showToast]
  );

  const handleUpdatePreferences = useCallback(
    (next: UserPreferences) => {
      setPreferences(next);
      savePreferences(next);
    },
    []
  );

  const handleClearAllData = useCallback(() => {
    clearAllLocalData();
    setWatchlist([]);
    setRecentlyViewed([]);
    setPreferences({ defaultAudio: 'sub', imageQuality: 'standard', reducedMotion: false });
    showToast('Local library data cleared');
  }, [showToast]);

  const handleRecordHistory = useCallback(
    (entry: Omit<RecentlyViewedEntry, 'key' | 'viewedAt'>) => {
      setRecentlyViewed((prev) => recordRecentlyViewed(prev, entry));
    },
    []
  );

  const handleShare = useCallback(
    async (title: string) => {
      const shareUrl = window.location.href;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareUrl);
          showToast(`Link copied for “${title}”`);
        } else {
          showToast('Copy the URL from your browser address bar to share.');
        }
      } catch {
        showToast('Copy the URL from your browser address bar to share.');
      }
    },
    [showToast]
  );

  const handleOpenItem = useCallback(
    (item: MediaSummary) => {
      navigate({ page: 'detail', kind: item.kind, tmdbId: item.tmdbId });
    },
    [navigate]
  );

  const handlePlayFromCard = useCallback(
    (item: MediaSummary) => {
      if (item.kind === 'anime') {
        // Navigate to detail view first so the MAL ID is verified before opening Vidly anime player
        navigate({ page: 'detail', kind: 'anime', tmdbId: item.tmdbId });
        return;
      }
      navigate({
        page: 'player',
        kind: item.kind,
        tmdbId: item.tmdbId,
        season: item.kind === 'tv' ? 1 : undefined,
        episode: item.kind === 'tv' ? 1 : undefined,
      });
    },
    [navigate]
  );

  const handlePlayFromDetail = useCallback(
    (target: {
      detail: MediaDetail;
      season?: number;
      episode?: number;
      audio?: AnimeAudioMode;
      malId?: number | null;
    }) => {
      navigate({
        page: 'player',
        kind: target.detail.kind,
        tmdbId: target.detail.tmdbId,
        season: target.season,
        episode: target.episode,
        audio: target.audio,
        malId: target.malId,
      });
    },
    [navigate]
  );

  const handleResumeRecent = useCallback(
    (entry: RecentlyViewedEntry) => {
      if (entry.kind === 'anime' && !entry.malId) {
        navigate({ page: 'detail', kind: 'anime', tmdbId: entry.tmdbId });
        return;
      }
      navigate({
        page: 'player',
        kind: entry.kind,
        tmdbId: entry.tmdbId,
        season: entry.seasonNumber ?? 1,
        episode: entry.episodeNumber ?? 1,
        audio: entry.audioMode ?? preferences.defaultAudio,
        malId: entry.malId,
      });
    },
    [navigate, preferences.defaultAudio]
  );

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ivory pb-[calc(60px+env(safe-area-inset-bottom,0px))] lg:pb-0 lg:pl-[76px]">
      <Header
        route={route}
        watchlistCount={watchlist.length}
        pwa={pwa}
        onNavigate={navigate}
        onOpenPreferences={() => setPrefsOpen(true)}
        onOpenIOSGuide={() => setIosGuideOpen(true)}
        onInstalledToast={() => showToast('LUMORA installed')}
      />

      <main className="flex-1">
        <ViewErrorBoundary onReset={() => navigate({ page: 'home' })}>
          <Suspense fallback={<RouteFallback />}>
            {route.page === 'home' && (
              <HomeView
                data={homeData}
                loading={homeLoading}
                error={homeError}
                watchlist={watchlist}
                savedKeys={savedKeys}
                recentlyViewed={recentlyViewed}
                imageQuality={preferences.imageQuality}
                onRetry={loadHomeData}
                onNavigate={navigate}
                onOpenItem={handleOpenItem}
                onPlayItem={handlePlayFromCard}
                onToggleSave={handleToggleSave}
                onOpenPreferences={() => setPrefsOpen(true)}
              />
            )}

            {(route.page === 'movies' ||
              route.page === 'series' ||
              route.page === 'anime' ||
              route.page === 'discover') && (
              <CatalogView
                mode={route.page}
                savedKeys={savedKeys}
                imageQuality={preferences.imageQuality}
                onOpenItem={handleOpenItem}
                onToggleSave={handleToggleSave}
                onOpenPreferences={() => setPrefsOpen(true)}
              />
            )}

            {route.page === 'search' && (
              <SearchView
                initialQuery={route.initialQuery}
                savedKeys={savedKeys}
                imageQuality={preferences.imageQuality}
                onOpenItem={handleOpenItem}
                onToggleSave={handleToggleSave}
                onOpenPreferences={() => setPrefsOpen(true)}
              />
            )}

            {route.page === 'mylist' && (
              <MyListView
                watchlist={watchlist}
                recentlyViewed={recentlyViewed}
                savedKeys={savedKeys}
                imageQuality={preferences.imageQuality}
                onOpenItem={handleOpenItem}
                onToggleSave={handleToggleSave}
                onResumeRecent={handleResumeRecent}
                onRemoveRecent={(key) => setRecentlyViewed((prev) => removeRecentlyViewed(prev, key))}
                onClearRecent={() => {
                  clearRecentlyViewed();
                  setRecentlyViewed([]);
                  showToast('Recently viewed history cleared');
                }}
                onNavigate={navigate}
              />
            )}

            {route.page === 'detail' && (
              <DetailView
                kind={route.kind}
                tmdbId={route.tmdbId}
                defaultAudio={preferences.defaultAudio}
                savedKeys={savedKeys}
                imageQuality={preferences.imageQuality}
                onBack={() => window.history.back()}
                onPlay={handlePlayFromDetail}
                onOpenItem={handleOpenItem}
                onToggleSave={handleToggleSave}
                onShare={handleShare}
                onOpenPreferences={() => setPrefsOpen(true)}
              />
            )}

            {route.page === 'player' && (
              <PlayerView
                kind={route.kind}
                tmdbId={route.tmdbId}
                initialSeason={route.season}
                initialEpisode={route.episode}
                initialAudio={route.audio ?? preferences.defaultAudio}
                initialMalId={route.malId ?? null}
                savedKeys={savedKeys}
                imageQuality={preferences.imageQuality}
                onBackToDetails={(k, id) => navigate({ page: 'detail', kind: k, tmdbId: id })}
                onReturnBrowsing={() =>
                  navigate({ page: route.kind === 'movie' ? 'movies' : route.kind === 'tv' ? 'series' : 'anime' })
                }
                onOpenItem={handleOpenItem}
                onToggleSave={handleToggleSave}
                onRecordHistory={handleRecordHistory}
                onUpdateRouteParams={updatePlayerUrlSilently}
              />
            )}
          </Suspense>
        </ViewErrorBoundary>
      </main>

      <Footer
        onNavigate={navigate}
        onOpenLegal={(docId) => setLegalDocId(docId)}
      />

      <LegalModal docId={legalDocId} onClose={() => setLegalDocId(null)} />

      <PreferencesDrawer
        open={prefsOpen}
        preferences={preferences}
        serverStatus={serverStatus}
        watchlistCount={watchlist.length}
        recentCount={recentlyViewed.length}
        pwa={pwa}
        onClose={() => setPrefsOpen(false)}
        onUpdatePreferences={handleUpdatePreferences}
        onClearAllData={handleClearAllData}
        onOpenIOSGuide={() => setIosGuideOpen(true)}
        onInstalledToast={() => showToast('LUMORA installed')}
      />

      <IOSInstallGuideModal
        open={iosGuideOpen}
        isSafariIOS={pwa.isSafariIOS}
        onClose={() => setIosGuideOpen(false)}
      />

      {route.page !== 'player' && (
        <PWAInstallPromptBar
          pwa={pwa}
          onInstalledToast={() => showToast('LUMORA installed')}
        />
      )}

      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(74px+env(safe-area-inset-bottom,0px))] lg:bottom-6 left-1/2 lg:left-[calc(50%+38px)] -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-surface border border-edge text-[13px] font-medium text-ivory shadow-[0_8px_24px_rgba(0,0,0,0.6)] animate-lumora-enter whitespace-nowrap max-w-[92vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
