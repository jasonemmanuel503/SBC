import Dexie, { type Table } from 'dexie';

export interface SyncQueueItem {
  id: string;
  entityType: string;
  entityId: string;
  action: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
  clientUpdatedAt: string;
  attempts: number;
  nextRetryAt?: string;
  lastError?: string;
}

export interface SyncConflict {
  id: string;
  entityType: string;
  entityId: string;
  localUpdatedAt: string;
  serverUpdatedAt: string;
  localPayload: unknown;
  serverPayload: unknown;
  createdAt: string;
  resolvedAt?: string;
}

export interface KvCacheEntry {
  key: string;
  value: unknown;
  updatedAt: string;
}

export interface StoredLessonPlan {
  id: string;
  section: 'secondary' | 'primary' | 'nursery';
  className: string;
  subject: string;
  topic: string;
  language: 'en' | 'fr';
  durationPeriods: number;
  plan: {
    title: string;
    objectives: string[];
    competencyTargeted: string;
    materials: string[];
    stages: Array<{
      phase: string;
      durationMinutes: number;
      teacherActivity: string;
      learnerActivity: string;
    }>;
    assessmentQuestions: string[];
    homework: string;
    bilingualKeyTerms: Array<{ en: string; fr: string }>;
  };
  createdAt: string;
}

export interface PrimaryNurseryRecord {
  id: string;
  section: 'primary' | 'nursery';
  className: string;
  pupilName: string;
  term: 1 | 2 | 3;
  competencies: Record<string, 'Excellent' | 'Acquired' | 'Nearly acquired' | 'Not acquired'>;
  observation: string;
  updatedAt: string;
}

export interface DraftRecord {
  id: string;
  key: string;
  data: unknown;
  updatedAt: string;
}

class SavannahOfflineDB extends Dexie {
  syncQueue!: Table<SyncQueueItem, string>;
  conflicts!: Table<SyncConflict, string>;
  kvCache!: Table<KvCacheEntry, string>;
  marksDrafts!: Table<DraftRecord, string>;
  attendanceDrafts!: Table<DraftRecord, string>;
  lessonDrafts!: Table<DraftRecord, string>;
  lessonPlans!: Table<StoredLessonPlan, string>;
  primaryNurseryRecords!: Table<PrimaryNurseryRecord, string>;

  constructor() {
    super('savannah_school_offline_v1');
    this.version(1).stores({
      syncQueue: 'id, entityType, createdAt',
      kvCache: 'key, updatedAt',
      lessonPlans: 'id, section, createdAt',
      primaryNurseryRecords: 'id, section, className, term',
    });
    this.version(2).stores({
      syncQueue: 'id, entityType, entityId, createdAt, nextRetryAt',
      conflicts: 'id, entityType, entityId, createdAt',
      kvCache: 'key, updatedAt',
      lessonPlans: 'id, section, createdAt',
      primaryNurseryRecords: 'id, section, className, term',
    });
    this.version(3).stores({
      syncQueue: 'id, entityType, entityId, createdAt, nextRetryAt',
      conflicts: 'id, entityType, entityId, createdAt',
      kvCache: 'key, updatedAt',
      marksDrafts: 'id, key, updatedAt',
      attendanceDrafts: 'id, key, updatedAt',
      lessonDrafts: 'id, key, updatedAt',
      lessonPlans: 'id, section, createdAt',
      primaryNurseryRecords: 'id, section, className, term',
    });
  }
}

export const offlineDb = new SavannahOfflineDB();

const LAST_SYNCED_KEY = 'meta:last_synced_at';

const MAX_BACKOFF_MS = 60_000;

function nextBackoffIso(attempts: number): string {
  const delayMs = Math.min(Math.pow(2, attempts) * 2000, MAX_BACKOFF_MS);
  return new Date(Date.now() + delayMs).toISOString();
}

export async function queueSyncMutation(
  entityType: string,
  entityId: string,
  action: 'upsert' | 'delete',
  payload: unknown,
  clientUpdatedAt: string = new Date().toISOString()
): Promise<void> {
  const now = new Date().toISOString();
  const item: SyncQueueItem = {
    id: `${entityType}:${entityId}:${Date.now()}`,
    entityType,
    entityId,
    action,
    payload,
    createdAt: now,
    clientUpdatedAt,
    attempts: 0,
  };
  try {
    // Collapse older pending upserts for the same entity so only the latest local write is queued
    const existing = await offlineDb.syncQueue
      .where('entityId')
      .equals(entityId)
      .filter((row) => row.entityType === entityType && row.action === action)
      .primaryKeys();
    if (existing.length > 0) {
      await offlineDb.syncQueue.bulkDelete(existing);
    }
    await offlineDb.syncQueue.put(item);
  } catch {
    // IndexedDB unavailable in private browsing; ignore silently
  }
}

export interface SyncFlushResult {
  synced: number;
  remaining: number;
  conflicts: number;
}

export async function flushSyncQueue(
  authToken: string | null,
  force = false
): Promise<SyncFlushResult> {
  if (!authToken || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const remaining = await offlineDb.syncQueue.count().catch(() => 0);
    const conflicts = await offlineDb.conflicts.count().catch(() => 0);
    return { synced: 0, remaining, conflicts };
  }

  const nowIso = new Date().toISOString();
  const allPending = await offlineDb.syncQueue.orderBy('createdAt').limit(100).toArray();
  const ready = force
    ? allPending
    : allPending.filter((item) => !item.nextRetryAt || item.nextRetryAt <= nowIso);

  if (ready.length === 0) {
    const conflicts = await offlineDb.conflicts.count().catch(() => 0);
    return { synced: 0, remaining: allPending.length, conflicts };
  }

  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        items: ready.map((p) => ({
          id: p.id,
          entityType: p.entityType,
          entityId: p.entityId,
          action: p.action,
          clientUpdatedAt: p.clientUpdatedAt || p.createdAt,
          payload: p.payload,
        })),
      }),
    });

    if (!res.ok) {
      // Exponential backoff for retryable server failures
      await Promise.all(
        ready.map((item) =>
          offlineDb.syncQueue.update(item.id, {
            attempts: item.attempts + 1,
            nextRetryAt: nextBackoffIso(item.attempts + 1),
            lastError: `HTTP ${res.status}`,
          })
        )
      );
      const conflicts = await offlineDb.conflicts.count().catch(() => 0);
      return { synced: 0, remaining: allPending.length, conflicts };
    }

    const data = (await res.json()) as {
      acceptedIds?: string[];
      conflicts?: Array<{
        id: string;
        entityType: string;
        entityId: string;
        localUpdatedAt: string;
        serverUpdatedAt: string;
        localPayload: unknown;
        serverPayload: unknown;
      }>;
    };

    const accepted = data.acceptedIds ?? [];
    const serverConflicts = data.conflicts ?? [];

    if (serverConflicts.length > 0) {
      const conflictRows: SyncConflict[] = serverConflicts.map((c) => ({
        id: `conflict:${c.entityType}:${c.entityId}:${Date.now()}`,
        entityType: c.entityType,
        entityId: c.entityId,
        localUpdatedAt: c.localUpdatedAt,
        serverUpdatedAt: c.serverUpdatedAt,
        localPayload: c.localPayload,
        serverPayload: c.serverPayload,
        createdAt: new Date().toISOString(),
      }));
      await offlineDb.conflicts.bulkPut(conflictRows);
      // Remove conflicted queue entries only AFTER preserving the local copy in `conflicts`
      await offlineDb.syncQueue.bulkDelete(serverConflicts.map((c) => c.id));
    }

    if (accepted.length > 0) {
      await offlineDb.syncQueue.bulkDelete(accepted);
      await saveCachedValue(LAST_SYNCED_KEY, new Date().toISOString());
    }

    const remaining = await offlineDb.syncQueue.count();
    const conflicts = await offlineDb.conflicts.count();
    return { synced: accepted.length, remaining, conflicts };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    await Promise.all(
      ready.map((item) =>
        offlineDb.syncQueue.update(item.id, {
          attempts: item.attempts + 1,
          nextRetryAt: nextBackoffIso(item.attempts + 1),
          lastError: msg,
        })
      )
    );
    const conflicts = await offlineDb.conflicts.count().catch(() => 0);
    return { synced: 0, remaining: allPending.length, conflicts };
  }
}

export async function getSyncSummary(): Promise<{ pending: number; conflicts: number; maxAttempts: number }> {
  try {
    const [items, conflicts] = await Promise.all([
      offlineDb.syncQueue.toArray(),
      offlineDb.conflicts.count(),
    ]);
    const maxAttempts = items.reduce((m, it) => Math.max(m, it.attempts), 0);
    return { pending: items.length, conflicts, maxAttempts };
  } catch {
    return { pending: 0, conflicts: 0, maxAttempts: 0 };
  }
}

export async function listSyncConflicts(): Promise<SyncConflict[]> {
  try {
    return await offlineDb.conflicts.orderBy('createdAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function dismissSyncConflict(id: string): Promise<void> {
  try {
    await offlineDb.conflicts.delete(id);
  } catch {
    // ignore
  }
}

export async function saveCachedValue(key: string, value: unknown): Promise<void> {
  try {
    await offlineDb.kvCache.put({ key, value, updatedAt: new Date().toISOString() });
  } catch {
    // ignore
  }
}

export async function loadCachedValue<T>(key: string): Promise<T | null> {
  try {
    const row = await offlineDb.kvCache.get(key);
    return (row?.value as T) ?? null;
  } catch {
    return null;
  }
}

export async function getLastSyncedAt(): Promise<string | null> {
  return loadCachedValue<string>(LAST_SYNCED_KEY);
}

export type DraftBucket = 'marks' | 'attendance' | 'lessons';

function draftTable(bucket: DraftBucket): Table<DraftRecord, string> {
  return bucket === 'marks'
    ? offlineDb.marksDrafts
    : bucket === 'attendance'
    ? offlineDb.attendanceDrafts
    : offlineDb.lessonDrafts;
}

export async function saveOfflineDraft(bucket: DraftBucket, key: string, data: unknown): Promise<void> {
  try {
    await draftTable(bucket).put({
      id: `${bucket}:${key}`,
      key,
      data,
      updatedAt: new Date().toISOString(),
    });
  } catch {
    // ignore storage errors
  }
}

export async function loadOfflineDraft<T>(bucket: DraftBucket, key: string): Promise<T | null> {
  try {
    const row = await draftTable(bucket).get(`${bucket}:${key}`);
    return (row?.data as T) ?? null;
  } catch {
    return null;
  }
}

export async function clearOfflineDraft(bucket: DraftBucket, key: string): Promise<void> {
  try {
    await draftTable(bucket).delete(`${bucket}:${key}`);
  } catch {
    // ignore
  }
}

export async function resolveSyncConflict(
  conflictId: string,
  resolution: 'keep_local' | 'accept_server'
): Promise<void> {
  try {
    const conflict = await offlineDb.conflicts.get(conflictId);
    if (!conflict) return;
    if (resolution === 'keep_local') {
      await queueSyncMutation(
        conflict.entityType,
        conflict.entityId,
        'upsert',
        conflict.localPayload,
        new Date().toISOString()
      );
    }
    await offlineDb.conflicts.delete(conflictId);
  } catch {
    // ignore
  }
}

