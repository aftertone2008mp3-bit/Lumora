import { useEffect } from 'react';
import { Check, Download, PlusSquare, Share, X } from 'lucide-react';
import { LumoraLogo } from './LumoraLogo.tsx';
import type { PWAInstallState } from '../hooks/usePWAInstall.ts';

interface IOSInstallGuideModalProps {
  open: boolean;
  isSafariIOS: boolean;
  onClose: () => void;
}

export function IOSInstallGuideModal({ open, isSafariIOS, onClose }: IOSInstallGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-canvas/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ios-install-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-surface border border-edge p-6 text-ivory animate-lumora-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <LumoraLogo showWordmark={false} size="sm" tone="light" />
            <div>
              <h2 id="ios-install-title" className="text-[16px] font-semibold text-ivory">
                Install LUMORA
              </h2>
              <p className="text-[12px] text-silver">Add to your Home Screen</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-full inline-flex items-center justify-center text-silver hover:text-ivory hover:bg-elevated transition-colors cursor-pointer"
            aria-label="Close installation guide"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        {!isSafariIOS && (
          <p className="text-[12px] text-ivory/85 bg-elevated border border-edge rounded-lg px-3 py-2 mb-4">
            Open this page in <strong>Safari</strong> to add LUMORA to your Home Screen.
          </p>
        )}

        <ol className="space-y-3.5 text-[13px] text-ivory/90">
          <li className="flex items-start gap-3">
            <span className="h-7 w-7 rounded-lg bg-elevated border border-edge inline-flex items-center justify-center shrink-0 mt-0.5">
              <Share className="w-3.5 h-3.5 text-champagne" strokeWidth={1.8} />
            </span>
            <span className="leading-relaxed">
              Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="h-7 w-7 rounded-lg bg-elevated border border-edge inline-flex items-center justify-center shrink-0 mt-0.5">
              <PlusSquare className="w-3.5 h-3.5 text-champagne" strokeWidth={1.8} />
            </span>
            <span className="leading-relaxed">
              Scroll down and choose <strong>Add to Home Screen</strong>.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="h-7 w-7 rounded-lg bg-elevated border border-edge inline-flex items-center justify-center shrink-0 mt-0.5">
              <Check className="w-3.5 h-3.5 text-champagne" strokeWidth={1.8} />
            </span>
            <span className="leading-relaxed">
              Tap <strong>Add</strong> to launch LUMORA as a standalone app.
            </span>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full py-2.5 rounded-lg bg-champagne text-canvas text-[13px] font-semibold hover:bg-champagne-hover transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

interface PWAInstallPromptBarProps {
  pwa: PWAInstallState;
  onInstalledToast: () => void;
}

/**
 * Quiet, one-time dismissible install prompt shown only when the browser
 * fires beforeinstallprompt (Android / supported desktop Chromium).
 */
export function PWAInstallPromptBar({ pwa, onInstalledToast }: PWAInstallPromptBarProps) {
  if (!pwa.isInstallable || pwa.isInstalled || pwa.promptDismissed) return null;

  const handleInstall = async () => {
    const accepted = await pwa.install();
    if (accepted) onInstalledToast();
  };

  return (
    <div
      role="region"
      aria-label="Install LUMORA app"
      className="fixed bottom-[calc(72px+env(safe-area-inset-bottom,0px))] lg:bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-40 sm:w-[340px] rounded-xl bg-surface border border-edge p-3.5 flex items-center gap-3 animate-lumora-enter"
    >
      <div className="h-10 w-10 rounded-lg bg-canvas border border-edge/80 inline-flex items-center justify-center shrink-0">
        <LumoraLogo showWordmark={false} size="xs" tone="light" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-ivory truncate">Install LUMORA</p>
        <p className="text-[11px] text-silver truncate">Launch directly from your home screen</p>
      </div>
      <button
        type="button"
        onClick={handleInstall}
        className="px-3.5 py-1.5 rounded-lg bg-champagne text-canvas text-[12px] font-semibold hover:bg-champagne-hover transition-colors cursor-pointer shrink-0 whitespace-nowrap"
      >
        Install
      </button>
      <button
        type="button"
        onClick={pwa.dismissPrompt}
        className="h-7 w-7 rounded-full inline-flex items-center justify-center text-silver hover:text-ivory transition-colors cursor-pointer shrink-0"
        aria-label="Dismiss install prompt"
      >
        <X className="w-3.5 h-3.5" strokeWidth={1.8} />
      </button>
    </div>
  );
}

interface PWAInstallPrefsCardProps {
  pwa: PWAInstallState;
  onOpenIOSGuide: () => void;
  onInstalledToast: () => void;
}

export function PWAInstallPrefsCard({ pwa, onOpenIOSGuide, onInstalledToast }: PWAInstallPrefsCardProps) {
  if (pwa.isInstalled) {
    return (
      <div className="rounded-lg border border-edge bg-canvas p-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-[13px] font-medium text-ivory">Installed app</p>
          <p className="text-[12px] text-silver mt-0.5">Running in standalone mode.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-champagne">
          <Check className="w-3.5 h-3.5" strokeWidth={2} />
          Active
        </span>
      </div>
    );
  }

  if (pwa.isInstallable) {
    return (
      <div className="rounded-lg border border-edge bg-canvas p-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ivory">Install LUMORA</p>
          <p className="text-[12px] text-silver mt-0.5">Add as a standalone app on this device.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            const ok = await pwa.install();
            if (ok) onInstalledToast();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-champagne text-canvas text-[12px] font-semibold hover:bg-champagne-hover transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" strokeWidth={2} />
          Install
        </button>
      </div>
    );
  }

  if (pwa.isIOS) {
    return (
      <div className="rounded-lg border border-edge bg-canvas p-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ivory">Install on iPhone / iPad</p>
          <p className="text-[12px] text-silver mt-0.5">Use Safari&apos;s Share menu to add LUMORA.</p>
        </div>
        <button
          type="button"
          onClick={onOpenIOSGuide}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-elevated border border-edge text-ivory text-[12px] font-medium hover:border-champagne/60 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          How to Install
        </button>
      </div>
    );
  }

  return null;
}
