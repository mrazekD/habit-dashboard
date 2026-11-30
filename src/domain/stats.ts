import type { Entry } from './types';

/** Lokální den jako YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Posun o `delta` dní od klíče dne (počítá v lokálním kalendáři, odolné vůči změně času). */
export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta));
}

/** Posledních `n` dní včetně `today`, od nejstaršího po dnešek. */
export function lastDays(today: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));
}

function active(entries: Entry[]): Entry[] {
  return entries.filter((e) => e.deletedAt === null);
}

/** Dny, ve kterých existuje alespoň jeden záznam. */
export function doneDays(entries: Entry[]): Set<string> {
  return new Set(active(entries).map((e) => e.localDay));
}

/** Součet opakování za každý den. */
export function repsByDay(entries: Entry[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of active(entries)) {
    if (e.value !== null) map.set(e.localDay, (map.get(e.localDay) ?? 0) + e.value);
  }
  return map;
}

/**
 * Série po sobě jdoucích splněných dní. Série přežije, pokud dnes ještě není
 * splněno, ale včera bylo (dnešek není ztracený).
 */
export function streak(done: Set<string>, today: string): number {
  let day = done.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (done.has(day)) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

export interface RepsProgress {
  todayTotal: number;
  bestDay: { day: string; total: number } | null;
  last7: number;
  prev7: number;
  /** Změna posledních 7 dní proti předchozím 7 v procentech, nebo null bez srovnání. */
  deltaPct: number | null;
}

export function repsProgress(reps: Map<string, number>, today: string): RepsProgress {
  const sum = (days: string[]) => days.reduce((a, d) => a + (reps.get(d) ?? 0), 0);
  const last14 = lastDays(today, 14);
  const prev7 = sum(last14.slice(0, 7));
  const last7 = sum(last14.slice(7));
  let bestDay: RepsProgress['bestDay'] = null;
  for (const [day, total] of reps) {
    if (!bestDay || total > bestDay.total || (total === bestDay.total && day > bestDay.day)) bestDay = { day, total };
  }
  return {
    todayTotal: reps.get(today) ?? 0,
    bestDay,
    last7,
    prev7,
    deltaPct: prev7 > 0 ? Math.round(((last7 - prev7) / prev7) * 100) : null
  };
}
