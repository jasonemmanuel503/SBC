import { useEffect, useState } from 'react';
import { LuRefreshCw, LuWifiOff } from 'react-icons/lu';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { flushSyncQueue, offlineDb } from '@/lib/offlineDb';
import { useAppStore } from '@/store/useAppStore';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const authToken = useAppStore((s) => s.authToken);
  const showToast = useAppStore((s) => s.showToast);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const refresh = () => {
      void offlineDb.syncQueue.count().then(setQueuedCount).catch(() => setQueuedCount(0));
    };
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isOnline && authToken && queuedCount > 0 && !syncing) {
      setSyncing(true);
      void flushSyncQueue(authToken)
        .then((res) => {
          setQueuedCount(res.remaining);
          if (res.synced > 0) showToast(`Synced ${res.synced} offline change(s).`);
        })
        .finally(() => setSyncing(false));
    }
  }, [isOnline, authToken, queuedCount, syncing, showToast]);

  if (isOnline && queuedCount === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-40 no-print flex items-center gap-2 rounded-[12px] bg-[#92400e] text-white px-3 py-2 text-xs font-semibold shadow-lg">
      {!isOnline ? (
        <>
          <LuWifiOff size={14} className="shrink-0" />
          <span>Offline Mode — Changes saved on device{queuedCount > 0 ? ` (${queuedCount})` : ''}.</span>
        </>
      ) : (
        <>
          <LuRefreshCw size={13} className={syncing ? 'animate-spin shrink-0' : 'shrink-0'} />
          <span>{queuedCount} offline change(s) pending sync</span>
          <button
            type="button"
            onClick={() => {
              setSyncing(true);
              void flushSyncQueue(authToken)
                .then((res) => {
                  setQueuedCount(res.remaining);
                  showToast(res.synced > 0 ? `Synced ${res.synced} change(s).` : 'Queue checked — sign in to sync.');
                })
                .finally(() => setSyncing(false));
            }}
            className="ml-1 underline font-bold cursor-pointer"
          >
            Sync
          </button>
        </>
      )}
    </div>
  );
}
