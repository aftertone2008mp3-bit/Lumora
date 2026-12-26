import { useEffect, useState } from 'react';
import { Download, Trash2, X } from 'lucide-react';
import { PWAInstallPrefsCard } from './PWAInstallButton.tsx';
import type { PWAInstallState } from '../hooks/usePWAInstall.ts';
import type { ServerStatus, UserPreferences } from '../types.ts';
import { exportLocalData } from '../lib/storage.ts';

interface PreferencesDrawerProps {
  open: boolean;
  preferences: UserPreferences;
  serverStatus: ServerStatus | null;
  watchlistCount: number;
  recentCount: number;
  pwa: PWAInstallState;
  onClose: () => void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onClearAllData: () => void;
  onOpenIOSGuide: () => void;
  onInstalledToast: () => void;
}

export function PreferencesDrawer({
  open,
  preferences,
  serverStatus,
  watchlistCount,
  recentCount,
  pwa,
  onClose,
  onUpdatePreferences,
  onClearAllData,
  onOpenIOSGuide,
  onInstalledToast,
}: PreferencesDrawerProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmClear(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleExport = () => {
    const json = exportLocalData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumora-local-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-canvas/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prefs-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full bg-surface border-l border-edge p-6 sm:p-8 flex flex-col overflow-y-auto animate-lumora-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-edge/70 pb-5 mb-6">
          <div>
            <h2 id="prefs-title" className="text-2xl font-semibold text-ivory">
              Preferences
            </h2>
            <p className="text-[13px] text-silver mt-1">Stored locally in this browser</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full inline-flex items-center justify-center bg-elevated border border-edge text-silver hover:text-ivory hover:border-champagne/60 transition-colors cursor-pointer"
            aria-label="Close preferences"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="space-y-8 flex-1">
          {(pwa.isInstalled || pwa.isInstallable || pwa.isIOS) && (
            <div>
              <h3 className="text-[12px] font-medium text-silver mb-3">Application</h3>
              <PWAInstallPrefsCard
                pwa={pwa}
                onOpenIOSGuide={() => {
                  onClose();
                  onOpenIOSGuide();
                }}
                onInstalledToast={onInstalledToast}
              />
            </div>
          )}

          <div>
            <h3 className="text-[12px] font-medium text-silver mb-3">Default anime audio</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {(['sub', 'dub'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, defaultAudio: mode })}
                  className={`py-2.5 px-4 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                    preferences.defaultAudio === mode
                      ? 'bg-champagne border-champagne text-canvas font-semibold'
                      : 'bg-elevated border-edge text-ivory/85 hover:border-champagne/50'
                  }`}
                >
                  {mode === 'sub' ? 'Subtitled' : 'Dubbed'}
                </button>
              ))}
            </div>
            <p className="text-[12px] text-silver mt-2 leading-relaxed">
              Applied by default when opening anime titles. Availability depends on upstream stream support.
            </p>
          </div>

          <div>
            <h3 className="text-[12px] font-medium text-silver mb-3">Image quality</h3>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  { id: 'standard', label: 'Standard HD' },
                  { id: 'saver', label: 'Data Saver' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePreferences({ ...preferences, imageQuality: opt.id })}
                  className={`py-2.5 px-4 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                    preferences.imageQuality === opt.id
                      ? 'bg-champagne border-champagne text-canvas font-semibold'
                      : 'bg-elevated border-edge text-ivory/85 hover:border-champagne/50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-y border-edge/70 py-4">
            <div>
              <p className="text-[14px] font-medium text-ivory">Reduce Motion</p>
              <p className="text-[12px] text-silver mt-0.5">Minimize UI and logo entrance animations.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.reducedMotion}
              onClick={() => onUpdatePreferences({ ...preferences, reducedMotion: !preferences.reducedMotion })}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                preferences.reducedMotion
                  ? 'bg-champagne border-champagne text-canvas font-semibold'
                  : 'bg-elevated border-edge text-ivory/85 hover:border-champagne/50'
              }`}
            >
              {preferences.reducedMotion ? 'On' : 'Off'}
            </button>
          </div>

          <div>
            <h3 className="text-[12px] font-medium text-silver mb-3">Service status</h3>
            <dl className="space-y-2.5 text-[13px] rounded-lg border border-edge p-4 bg-canvas">
              <div className="flex justify-between gap-4">
                <dt className="text-silver">Catalog proxy</dt>
                <dd className="text-ivory font-medium">
                  {serverStatus === null ? 'Checking…' : serverStatus.tmdbConfigured ? 'Connected' : 'Not configured'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-silver">Anime resolver</dt>
                <dd className="text-ivory">AniList / Jikan</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-silver">Storage</dt>
                <dd className="text-ivory">Local browser</dd>
              </div>
            </dl>
          </div>

          <div>
            <h3 className="text-[12px] font-medium text-silver mb-3">Local data</h3>
            <p className="text-[13px] text-silver tabular-nums mb-4">
              {watchlistCount} saved {watchlistCount === 1 ? 'title' : 'titles'} · {recentCount} continue watching
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium bg-elevated border border-edge text-ivory hover:border-champagne/60 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" strokeWidth={1.8} />
                Export JSON
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium bg-elevated border border-edge text-silver hover:text-ivory hover:border-edge transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.8} />
                  Clear Local Data
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onClearAllData();
                    setConfirmClear(false);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-semibold bg-champagne text-canvas hover:bg-champagne-hover transition-colors cursor-pointer"
                >
                  Confirm Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
