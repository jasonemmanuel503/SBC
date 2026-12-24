import Dexie, { type Table } from 'dexie';

export interface SyncQueueItem {
  id: string;
  entityType: string;
  entityId: string;
  action: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
  attempts: number;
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

class SavannahOfflineDB extends Dexie {
  syncQueue!: Table<SyncQueueItem, string>;
  kvCache!: Table<KvCacheEntry, string>;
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
  }
}

export const offlineDb = new SavannahOfflineDB();

export async function queueSyncMutation(
  entityType: string,
  entityId: string,
  action: 'upsert' | 'delete',
  payload: unknown
): Promise<void> {
  const item: SyncQueueItem = {
    id: `${entityType}:${entityId}:${Date.now()}`,
    entityType,
    entityId,
    action,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  try {
    await offlineDb.syncQueue.put(item);
  } catch {
    // IndexedDB unavailable in private browsing; ignore silently
  }
}

export async function flushSyncQueue(authToken: string | null): Promise<{ synced: number; remaining: number }> {
  if (!authToken || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    const remaining = await offlineDb.syncQueue.count().catch(() => 0);
    return { synced: 0, remaining };
  }
  const pending = await offlineDb.syncQueue.orderBy('createdAt').limit(100).toArray();
  if (pending.length === 0) return { synced: 0, remaining: 0 };

  try {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        items: pending.map((p) => ({
          id: p.id,
          entityType: p.entityType,
          entityId: p.entityId,
          action: p.action,
          payload: p.payload,
        })),
      }),
    });
    if (!res.ok) {
      return { synced: 0, remaining: pending.length };
    }
    const data = (await res.json()) as { acceptedIds?: string[] };
    const accepted = data.acceptedIds ?? [];
    if (accepted.length > 0) {
      await offlineDb.syncQueue.bulkDelete(accepted);
    }
    const remaining = await offlineDb.syncQueue.count();
    return { synced: accepted.length, remaining };
  } catch {
    return { synced: 0, remaining: pending.length };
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
