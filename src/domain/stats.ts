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

/** Den s nejvíce opakováními (při shodě novější). */
export function bestDay(reps: Map<string, number>): { day: string; total: number } | null {
  let best: { day: string; total: number } | null = null;
  for (const [day, total] of reps) {
    if (total <= 0) continue;
    if (!best || total > best.total || (total === best.total && day > best.day)) best = { day, total };
  }
  return best;
}

/** Pondělí týdne (týden je po–ne) obsahujícího daný den. */
export function weekStart(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const dow = new Date(y, m - 1, d).getDay(); // 0 = neděle
  return addDays(key, -((dow + 6) % 7));
}

/** Sedm dní týdne od pondělí, ve kterém leží `day`. */
export function weekDays(day: string): string[] {
  const start = weekStart(day);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function countInWeek(days: Set<string>, day: string): number {
  return weekDays(day).filter((d) => days.has(d)).length;
}

/** Dny, kdy je u veličiny součet opakování větší než nula. */
export function repsDays(reps: Map<string, number>): Set<string> {
  return new Set([...reps].filter(([, total]) => total > 0).map(([day]) => day));
}

export interface WeekStatus {
  count: number;
  goal: number;
  done: boolean;
  /** Kolik dní ještě chybí do splnění (0, když je hotovo). */
  remaining: number;
  /** Kolik dní do konce týdne zbývá včetně dneška. */
  daysLeft: number;
  /** Týden už nejde splnit, ani kdyby ses snažil každý zbývající den. */
  impossible: boolean;
}

export function weekStatus(days: Set<string>, today: string, goal: number): WeekStatus {
  const count = countInWeek(days, today);
  const remaining = Math.max(0, goal - count);
  const todayIdx = weekDays(today).indexOf(today);
  // Dny od dneška do neděle, ale dnešek se počítá jen, pokud ještě nemá záznam.
  const daysLeft = 7 - todayIdx;
  const available = daysLeft - (days.has(today) ? 1 : 0);
  return { count, goal, done: count >= goal, remaining, daysLeft, impossible: remaining > available };
}

/**
 * Série splněných týdnů. Rozpracovaný aktuální týden sérii nepřeruší: počítá se,
 * jen když už je splněn, jinak se série počítá od minulého týdne.
 */
export function weekStreak(days: Set<string>, today: string, goal: number): number {
  if (goal <= 0) return 0;
  let start = weekStart(today);
  if (countInWeek(days, start) < goal) start = addDays(start, -7);
  let n = 0;
  for (let i = 0; i < 520 && countInWeek(days, start) >= goal; i++) {
    n += 1;
    start = addDays(start, -7);
  }
  return n;
}

export interface WeekReps {
  /** Pondělí týdne. */
  start: string;
  total: number;
  days: number;
}

/** Součty opakování za posledních `n` týdnů včetně aktuálního, od nejstaršího. */
export function weeklyReps(reps: Map<string, number>, today: string, n: number): WeekReps[] {
  const thisWeek = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(thisWeek, -7 * (n - 1 - i));
    const wk = weekDays(start);
    return {
      start,
      total: wk.reduce((a, d) => a + (reps.get(d) ?? 0), 0),
      days: wk.filter((d) => (reps.get(d) ?? 0) > 0).length
    };
  });
}

export interface RepSet {
  id: string;
  ts: string;
  value: number;
}

/** Jednotlivé série (záznamy s počtem opakování) po dnech, v pořadí zápisu. */
export function setsByDay(entries: Entry[]): Map<string, RepSet[]> {
  const map = new Map<string, RepSet[]>();
  for (const e of active(entries)) {
    if (e.value === null) continue;
    const list = map.get(e.localDay) ?? [];
    list.push({ id: e.id, ts: e.ts, value: e.value });
    map.set(e.localDay, list);
  }
  for (const list of map.values()) list.sort((a, b) => a.ts.localeCompare(b.ts));
  return map;
}

/** Poslední den před `today`, kdy byla zapsána aspoň jedna série. */
export function previousSetDay(sets: Map<string, RepSet[]>, today: string): string | null {
  let best: string | null = null;
  for (const day of sets.keys()) if (day < today && (best === null || day > best)) best = day;
  return best;
}

export interface WeekSets {
  /** Pondělí týdne. */
  start: string;
  /** Jednotlivé série týdne v pořadí zápisu. */
  sets: number[];
  total: number;
}

/** Série za posledních `n` týdnů včetně aktuálního, od nejstaršího. */
export function weeklySets(sets: Map<string, RepSet[]>, today: string, n: number): WeekSets[] {
  const thisWeek = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const start = addDays(thisWeek, -7 * (n - 1 - i));
    const values = weekDays(start).flatMap((d) => (sets.get(d) ?? []).map((s) => s.value));
    return { start, sets: values, total: values.reduce((a, b) => a + b, 0) };
  });
}
