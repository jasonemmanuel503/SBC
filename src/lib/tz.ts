import { formatInTimeZone, toZonedTime } from 'date-fns-tz';
import type { PeriodSlot } from '@/types/domain';

export const SCHOOL_TIMEZONE = 'Africa/Douala';

/** Returns today's date string (YYYY-MM-DD) in Africa/Douala (UTC+1). */
export function getDoualaDateIso(date: Date = new Date()): string {
  return formatInTimeZone(date, SCHOOL_TIMEZONE, 'yyyy-MM-dd');
}

/** Returns current wall-clock time string (HH:mm) in Africa/Douala (UTC+1). */
export function getDoualaTimeHm(date: Date = new Date()): string {
  return formatInTimeZone(date, SCHOOL_TIMEZONE, 'HH:mm');
}

/** Returns true if the given ISO date (YYYY-MM-DD) falls on Monday–Friday in Africa/Douala. */
export function isDoualaWeekday(dateIso: string): boolean {
  const parsed = new Date(`${dateIso}T12:00:00+01:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const zoned = toZonedTime(parsed, SCHOOL_TIMEZONE);
  const day = zoned.getDay();
  return day >= 1 && day <= 5;
}

/** Formats an ISO timestamp for display in Africa/Douala time. */
export function formatDoualaTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return formatInTimeZone(d, SCHOOL_TIMEZONE, 'yyyy-MM-dd HH:mm');
}

/** Returns the active non-break timetable period code for current Douala time, or first period. */
export function getCurrentDoualaPeriod(timetable: PeriodSlot[], date: Date = new Date()): string {
  const teaching = timetable.filter((p) => !p.isBreak);
  if (teaching.length === 0) return 'P1';
  const hm = getDoualaTimeHm(date);
  const match = teaching.find((p) => hm >= p.start && hm <= p.end);
  return match?.code ?? teaching[0].code;
}

/** Counts Mon–Fri school days strictly after fromIso up to toIso in Africa/Douala. */
export function schoolDaysBetweenDouala(fromIso: string, toIso: string = getDoualaDateIso()): number {
  const start = new Date(`${fromIso}T12:00:00+01:00`);
  const end = new Date(`${toIso}T12:00:00+01:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    return 0;
  }
  let count = 0;
  const cursor = new Date(start.getTime());
  while (cursor < end) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = toZonedTime(cursor, SCHOOL_TIMEZONE).getDay();
    if (day >= 1 && day <= 5) count += 1;
    if (count > 366) break;
  }
  return count;
}

