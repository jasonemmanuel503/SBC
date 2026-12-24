import { useEffect, useState } from 'react';
import { LuTriangleAlert, LuRefreshCw, LuWifiOff } from 'react-icons/lu';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { flushSyncQueue, getSyncSummary } from '@/lib/offlineDb';
import { useAppStore } from '@/store/useAppStore';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const authToken = useAppStore((s) => s.authToken);
  const showToast = useAppStore((s) => s.showToast);
  const [queuedCount, setQueuedCount] = useState(0);
  const [conflictCount, setConflictCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const refresh = () => {
      void getSyncSummary().then((summary) => {
        setQueuedCount(summary.pending);
        setConflictCount(summary.conflicts);
      });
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
          setConflictCount(res.conflicts);
          if (res.synced > 0) showToast(`Synced ${res.synced} offline change(s).`);
          if (res.conflicts > 0) {
            showToast(`${res.conflicts} sync conflict(s) saved for review.`);
          }
        })
        .finally(() => setSyncing(false));
    }
  }, [isOnline, authToken, queuedCount, syncing, showToast]);

  if (isOnline && queuedCount === 0 && conflictCount === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-40 no-print flex items-center gap-2 rounded-[12px] bg-[#92400e] text-white px-3 py-2 text-xs font-semibold shadow-lg">
      {!isOnline ? (
        <>
          <LuWifiOff size={14} className="shrink-0" />
          <span>
            Waiting for network — saved on device{queuedCount > 0 ? ` (${queuedCount})` : ''}
          </span>
        </>
      ) : conflictCount > 0 && queuedCount === 0 ? (
        <>
          <LuTriangleAlert size={14} className="shrink-0" />
          <span>{conflictCount} edit conflict(s) preserved for review</span>
        </>
      ) : (
        <>
          <LuRefreshCw size={13} className={syncing ? 'animate-spin shrink-0' : 'shrink-0'} />
          <span>{queuedCount} change(s) pending sync</span>
          <button
            type="button"
            onClick={() => {
              setSyncing(true);
              void flushSyncQueue(authToken, true)
                .then((res) => {
                  setQueuedCount(res.remaining);
                  setConflictCount(res.conflicts);
                  showToast(
                    res.synced > 0
                      ? `Synced ${res.synced} change(s).`
                      : res.conflicts > 0
                      ? `${res.conflicts} conflict(s) kept for review.`
                      : 'Queue checked — sign in to sync.'
                  );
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
