import type { RealtimeChannel } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabaseClient';

export type RealtimeEventKind =
  | 'mark_sheet_sent'
  | 'mark_sheet_forwarded'
  | 'results_published'
  | 'attendance_absences'
  | 'lesson_submission'
  | 'lesson_verified'
  | 'payroll_updated'
  | 'payment_received'
  | 'reminder_sent'
  | 'announcement';

export interface SchoolRealtimeEvent {
  id: string;
  schoolId: string;
  targetRole: 'vp' | 'dm' | 'principal' | 'accountant' | 'parent' | 'teacher' | 'admin';
  kind: RealtimeEventKind;
  title: string;
  message: string;
  payload: Record<string, unknown>;
  createdAt: string;
  read?: boolean;
}

type Listener = (event: SchoolRealtimeEvent) => void;

const listeners = new Set<Listener>();
const recentEvents: SchoolRealtimeEvent[] = [];
const MAX_EVENTS = 100;

let activeChannel: RealtimeChannel | null = null;
let subscribedSchoolId: string | null = null;

/**
 * Emits a real-time notification event to both local listeners and the
 * Supabase Realtime broadcast channel (when Supabase keys are configured).
 */
export function publishSchoolEvent(
  event: Omit<SchoolRealtimeEvent, 'id' | 'createdAt'>
): SchoolRealtimeEvent {
  const full: SchoolRealtimeEvent = {
    ...event,
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };

  recentEvents.unshift(full);
  if (recentEvents.length > MAX_EVENTS) recentEvents.length = MAX_EVENTS;

  listeners.forEach((fn) => fn(full));

  if (isSupabaseConfigured && supabase && activeChannel) {
    void activeChannel.send({
      type: 'broadcast',
      event: full.kind,
      payload: full,
    });
  }

  return full;
}

export function subscribeSchoolEvents(schoolId: string, listener: Listener): () => void {
  listeners.add(listener);

  if (isSupabaseConfigured && supabase && subscribedSchoolId !== schoolId) {
    if (activeChannel) {
      void supabase.removeChannel(activeChannel);
    }
    subscribedSchoolId = schoolId;
    activeChannel = supabase
      .channel(`school-events:${schoolId}`)
      .on('broadcast', { event: 'mark_sheet_sent' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .on('broadcast', { event: 'attendance_absences' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .on('broadcast', { event: 'lesson_submission' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .on('broadcast', { event: 'payment_received' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .on('broadcast', { event: 'results_published' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .on('broadcast', { event: 'announcement' }, ({ payload }) => {
        if (payload) {
          const ev = payload as SchoolRealtimeEvent;
          if (!recentEvents.some((x) => x.id === ev.id)) {
            recentEvents.unshift(ev);
            listeners.forEach((fn) => fn(ev));
          }
        }
      })
      .subscribe();
  }

  return () => {
    listeners.delete(listener);
  };
}

export function listRecentSchoolEvents(
  targetRoles?: SchoolRealtimeEvent['targetRole'][]
): SchoolRealtimeEvent[] {
  if (!targetRoles || targetRoles.length === 0) return structuredClone(recentEvents);
  return structuredClone(
    recentEvents.filter((e) => targetRoles.includes(e.targetRole))
  );
}
