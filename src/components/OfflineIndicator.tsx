import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute top-[max(12px,env(safe-area-inset-top))] sm:top-[56px] left-1/2 -translate-x-1/2 z-50 px-3.5 py-1.5 rounded-full liquid-glass-dark-control text-[11.5px] font-semibold text-white flex items-center gap-1.5 shadow-lg whitespace-nowrap"
    >
      <WifiOff size={12} className="text-[#FF9F0A]" />
      <span>Offline · Playing saved music</span>
    </div>
  );
}
