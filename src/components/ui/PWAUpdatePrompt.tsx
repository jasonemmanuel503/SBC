import { useRegisterSW } from 'virtual:pwa-register/react';
import { LuRefreshCw, LuX } from 'react-icons/lu';

export function PWAUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, r) {
      if (r) {
        // Check for updates every hour when app stays open
        window.setInterval(() => {
          void r.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed top-4 right-4 z-[90] no-print flex items-center gap-3 rounded-[14px] bg-[var(--p2)] text-white px-4 py-3 text-xs font-semibold shadow-xl border border-white/15 max-w-sm"
    >
      <LuRefreshCw size={15} className="shrink-0" />
      <span className="leading-snug">A new version of Savannah School is ready.</span>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="shrink-0 rounded-[8px] bg-white text-[var(--p2)] px-2.5 py-1 text-[11px] font-extrabold cursor-pointer hover:opacity-95"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update notification"
        className="shrink-0 text-white/75 hover:text-white cursor-pointer"
      >
        <LuX size={15} />
      </button>
    </div>
  );
}
