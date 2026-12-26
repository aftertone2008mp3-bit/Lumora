import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall.ts';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(70px+env(safe-area-inset-bottom,0px))] lg:bottom-5 left-1/2 lg:left-[calc(50%+38px)] -translate-x-1/2 z-50 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-elevated border border-edge text-[12px] font-medium text-ivory whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-champagne" strokeWidth={1.8} />
      Offline — live catalog and video playback require a connection
    </div>
  );
}
