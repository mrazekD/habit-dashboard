import { weekDays } from './stats';
import type { Entry } from './types';

/** Délka pracovního dne, ze které se počítá "ostatní" čas. Zatím pevná. */
export const WORK_DAY_MIN = 480;
export const MEETING_LIMIT_MIN = 180;
export const FOCUS_WEEK_GOAL_MIN = 600;

function active(entries: Entry[]): Entry[] {
  return entries.filter((e) => e.deletedAt === null);
}

/** Součet minut (hodnot) za den. */
export function minutesByDay(entries: Entry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of active(entries)) map.set(e.localDay, (map.get(e.localDay) ?? 0) + (e.value ?? 0));
  return map;
}

/** Počet záznamů za den. */
export function countByDay(entries: Entry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of active(entries)) map.set(e.localDay, (map.get(e.localDay) ?? 0) + 1);
  return map;
}

/** Minuty jako h:mm, např. 195 → "3:15". */
export function formatHm(min: number): string {
  const m = Math.max(0, Math.round(min));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
}

export interface DayBreakdown {
  meet: number;
  focus: number;
  other: number;
  /** Délka dne, ze které se počítá. Při delší práci než 8 h se prodlouží. */
  total: number;
  meetPct: number;
  focusPct: number;
  otherPct: number;
}

/** Rozdělení pracovního dne na schůzky, soustředění a ostatní (zbytek, nezapsaný čas, drobnosti). */
export function dayBreakdown(meet: number, focus: number, dayMin = WORK_DAY_MIN): DayBreakdown {
  const total = Math.max(dayMin, meet + focus);
  const other = total - meet - focus;
  const meetPct = Math.round((meet / total) * 100);
  const focusPct = Math.round((focus / total) * 100);
  return { meet, focus, other, total, meetPct, focusPct, otherPct: Math.max(0, 100 - meetPct - focusPct) };
}

export interface WorkDay {
  day: string;
  meet: number;
  focus: number;
  drob: number;
}

/** Pondělí až neděle týdne, ve kterém je `today`. */
export function workWeek(
  meetBy: Map<string, number>, focusBy: Map<string, number>, drobBy: Map<string, number>, today: string
): WorkDay[] {
  return weekDays(today).map((day) => ({
    day, meet: meetBy.get(day) ?? 0, focus: focusBy.get(day) ?? 0, drob: drobBy.get(day) ?? 0
  }));
}

/** Minuty mezi dvěma okamžiky, zaokrouhlené na celé minuty, nejméně 1. */
export function elapsedMinutes(fromIso: string, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - new Date(fromIso).getTime()) / 60000));
}
