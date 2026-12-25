import { useEffect, useState } from 'react';
import {
  LuCheck,
  LuCloudOff,
  LuRefreshCw,
  LuTriangleAlert,
  LuWifi,
} from 'react-icons/lu';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  flushSyncQueue,
  getLastSyncedAt,
  getSyncSummary,
  listSyncConflicts,
  resolveSyncConflict,
  type SyncConflict,
} from '@/lib/offlineDb';
import { useAppStore } from '@/store/useAppStore';
import { Overlay } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/primitives';

function formatSyncTime(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const authToken = useAppStore((s) => s.authToken);
  const showToast = useAppStore((s) => s.showToast);

  const [queuedCount, setQueuedCount] = useState(0);
  const [conflictCount, setConflictCount] = useState(0);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const refreshSummary = () => {
    void Promise.all([getSyncSummary(), getLastSyncedAt()]).then(([summary, last]) => {
      setQueuedCount(summary.pending);
      setConflictCount(summary.conflicts);
      setLastSyncedAt(last);
    });
  };

  const runFlush = (force = false) => {
    if (!authToken || !isOnline || syncing) return;
    setSyncing(true);
    void flushSyncQueue(authToken, force)
      .then((res) => {
        setQueuedCount(res.remaining);
        setConflictCount(res.conflicts);
        if (res.synced > 0) {
          showToast(`Synced ${res.synced} offline change(s).`);
        }
        if (res.conflicts > 0) {
          showToast(`${res.conflicts} sync conflict(s) saved for review.`);
        }
        return getLastSyncedAt();
      })
      .then((last) => {
        if (last) setLastSyncedAt(last);
      })
      .finally(() => setSyncing(false));
  };

  useEffect(() => {
    refreshSummary();
    const timer = window.setInterval(refreshSummary, 4000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshSummary();
        if (navigator.onLine) runFlush(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [authToken, isOnline]);

  useEffect(() => {
    if (isOnline && authToken && queuedCount > 0 && !syncing) {
      runFlush(false);
    }
  }, [isOnline, authToken, queuedCount]);

  const openConflicts = async () => {
    const items = await listSyncConflicts();
    setConflicts(items);
    setDrawerOpen(true);
  };

  const handleResolve = async (id: string, choice: 'keep_local' | 'accept_server') => {
    await resolveSyncConflict(id, choice);
    const remaining = await listSyncConflicts();
    setConflicts(remaining);
    setConflictCount(remaining.length);
    if (choice === 'keep_local') {
      showToast('Local edit re-queued for sync.');
      if (isOnline && authToken) runFlush(true);
    } else {
      showToast('Server version accepted.');
    }
    refreshSummary();
  };

  const toneClass = !isOnline
    ? 'bg-[#92400e] text-white'
    : conflictCount > 0
    ? 'bg-[#9f1239] text-white'
    : syncing || queuedCount > 0
    ? 'bg-[#1e3a8a] text-white'
    : 'bg-white text-[var(--ink)] border border-[var(--line)]';

  return (
    <>
      <button
        type="button"
        onClick={() => void openConflicts()}
        title={lastSyncedAt ? `Last synced at ${formatSyncTime(lastSyncedAt)}` : 'Sync status'}
        className={`fixed bottom-20 md:bottom-4 left-4 z-40 no-print flex items-center gap-2 rounded-[12px] px-3 py-1.5 text-[11px] font-bold shadow-md cursor-pointer ${toneClass}`}
      >
        {!isOnline ? (
          <>
            <LuCloudOff size={13} className="shrink-0" />
            <span>
              Offline{queuedCount > 0 ? ` · ${queuedCount} saved` : ' · Drafts saved'}
            </span>
          </>
        ) : conflictCount > 0 ? (
          <>
            <LuTriangleAlert size={13} className="shrink-0" />
            <span>{conflictCount} conflict(s) · Review</span>
          </>
        ) : syncing ? (
          <>
            <LuRefreshCw size={12} className="animate-spin shrink-0" />
            <span>Syncing…</span>
          </>
        ) : queuedCount > 0 ? (
          <>
            <LuRefreshCw size={12} className="shrink-0" />
            <span>{queuedCount} pending sync</span>
          </>
        ) : (
          <>
            <LuWifi size={12} className="text-[var(--p)] shrink-0" />
            <span className="text-[var(--mut)]">
              Online{lastSyncedAt ? ` · ${formatSyncTime(lastSyncedAt)}` : ''}
            </span>
          </>
        )}
      </button>

      <Overlay
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Sync & offline status"
        subtitle={
          isOnline
            ? `Online · Last synced: ${formatSyncTime(lastSyncedAt)}`
            : 'Offline — changes remain queued safely on this device'
        }
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-[12px] bg-[var(--bg)] border border-[var(--line)] p-3 text-xs">
            <div>
              <div className="font-bold text-[var(--ink)]">Pending uploads: {queuedCount}</div>
              <div className="text-[var(--mut)]">Conflicts to review: {conflictCount}</div>
            </div>
            <Button
              size="sm"
              disabled={!isOnline || syncing || !authToken}
              icon={syncing ? <LuRefreshCw size={13} className="animate-spin" /> : <LuCheck size={13} />}
              onClick={() => runFlush(true)}
            >
              Sync now
            </Button>
          </div>

          {conflicts.length === 0 ? (
            <div className="text-xs text-[var(--mut)] py-4 text-center">
              No sync conflicts. All marks, attendance, and lesson drafts are in sync.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 max-h-80 overflow-y-auto">
              {conflicts.map((c) => (
                <div key={c.id} className="rounded-[12px] border border-[#fecdd3] bg-[#fff1f2] p-3 text-xs flex flex-col gap-2">
                  <div className="font-extrabold text-[#9f1239]">
                    {c.entityType} · {c.entityId}
                  </div>
                  <div className="text-[11px] text-[#881337]">
                    Local edit: {new Date(c.localUpdatedAt).toLocaleString()}
                    <br />
                    Server edit: {new Date(c.serverUpdatedAt).toLocaleString()}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button size="sm" onClick={() => void handleResolve(c.id, 'keep_local')}>
                      Keep mine
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void handleResolve(c.id, 'accept_server')}>
                      Accept server
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Overlay>
    </>
  );
}
