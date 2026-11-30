import { describe, expect, it } from 'vitest';
import {
  addDays, bestDay, countInWeek, doneDays, lastDays, previousSetDay, repsByDay, repsDays, setsByDay, weeklySets, weekDays, weekStart, weekStatus, weekStreak, weeklyReps
} from './stats';
import type { Entry } from './types';

function entry(localDay: string, value: number | null = null, deleted = false): Entry {
  return {
    id: Math.random().toString(36), tileId: 't', ts: localDay + 'T10:00:00.000Z', localDay, value, note: null, place: null,
    createdAt: '', updatedAt: '', deletedAt: deleted ? 'x' : null
  };
}

// 2026-11-23 je pondělí, 2026-11-29 neděle.
const MON = '2026-11-23';

describe('dny a týdny', () => {
  it('přechází přes hranici měsíce a roku i změnu času', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
  });
  it('lastDays vrací dny od nejstaršího po dnešek', () => {
    expect(lastDays('2026-11-22', 3)).toEqual(['2026-11-20', '2026-11-21', '2026-11-22']);
  });
  it('týden začíná pondělím, neděle patří do předchozího pondělí', () => {
    expect(weekStart('2026-11-23')).toBe('2026-11-23');
    expect(weekStart('2026-11-29')).toBe('2026-11-23');
    expect(weekStart('2026-11-30')).toBe('2026-11-30');
    expect(weekDays('2026-11-26')).toEqual([
      '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'
    ]);
  });
});

describe('weekStatus', () => {
  it('počítá dny a zbývá', () => {
    const days = new Set(['2026-11-23', '2026-11-25']);
    const s = weekStatus(days, '2026-11-26', 5);
    expect(s.count).toBe(2);
    expect(s.remaining).toBe(3);
    expect(s.done).toBe(false);
    expect(s.daysLeft).toBe(4); // čt, pá, so, ne
    expect(s.impossible).toBe(false);
  });
  it('týden je splněn, když počet dosáhne cíle', () => {
    const days = new Set(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-27', '2026-11-28']);
    const s = weekStatus(days, '2026-11-28', 5);
    expect(s.done).toBe(true);
    expect(s.remaining).toBe(0);
  });
  it('pozná, že týden už nejde splnit', () => {
    // v sobotu zbývají so + ne = 2 dny, ale chybí 3
    expect(weekStatus(new Set(['2026-11-23', '2026-11-24']), '2026-11-28', 5).impossible).toBe(true);
    // dnešní záznam už se do zbývajících dnů nepočítá
    expect(weekStatus(new Set(['2026-11-23', '2026-11-24', '2026-11-28']), '2026-11-28', 5).impossible).toBe(true);
    expect(weekStatus(new Set(['2026-11-23', '2026-11-24', '2026-11-25']), '2026-11-28', 5).impossible).toBe(false);
  });
});

describe('weekStreak', () => {
  const full = (monday: string, n: number) => Array.from({ length: n }, (_, i) => addDays(monday, i));
  it('je 0 bez záznamů', () => expect(weekStreak(new Set(), MON, 5)).toBe(0));
  it('rozpracovaný týden sérii nepřeruší', () => {
    const days = new Set([...full('2026-11-09', 5), ...full('2026-11-16', 5), '2026-11-23']);
    expect(weekStreak(days, '2026-11-24', 5)).toBe(2);
  });
  it('splněný aktuální týden se počítá', () => {
    const days = new Set([...full('2026-11-16', 5), ...full('2026-11-23', 5)]);
    expect(weekStreak(days, '2026-11-27', 5)).toBe(2);
  });
  it('nesplněný týden v minulosti sérii přeruší', () => {
    const days = new Set([...full('2026-11-02', 5), ...full('2026-11-09', 4), ...full('2026-11-16', 5)]);
    expect(weekStreak(days, '2026-11-23', 5)).toBe(1);
  });
  it('s cílem 3 stačí tři dny', () => {
    const days = new Set(['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27']);
    expect(weekStreak(days, '2026-11-27', 3)).toBe(2);
  });
});

describe('opakování', () => {
  it('sčítá série za den a ignoruje prosté i smazané záznamy', () => {
    const m = repsByDay([entry(MON, 10), entry(MON, 15), entry(MON, null), entry(MON, 99, true)]);
    expect(m.get(MON)).toBe(25);
    expect(repsDays(m).has(MON)).toBe(true);
  });
  it('den jen s prostým záznamem není dnem s opakováními', () => {
    const e = [entry(MON, null)];
    expect(doneDays(e).has(MON)).toBe(true);
    expect(repsDays(repsByDay(e)).has(MON)).toBe(false);
    expect(countInWeek(repsDays(repsByDay(e)), MON)).toBe(0);
  });
  it('weeklyReps vrací týdny od nejstaršího a součty', () => {
    const reps = new Map([['2026-11-17', 20], ['2026-11-19', 25], ['2026-11-23', 30]]);
    const w = weeklyReps(reps, '2026-11-25', 3);
    expect(w.map((x) => x.start)).toEqual(['2026-11-09', '2026-11-16', '2026-11-23']);
    expect(w.map((x) => x.total)).toEqual([0, 45, 30]);
    expect(w.map((x) => x.days)).toEqual([0, 2, 1]);
  });
  it('bestDay vybere největší součet, při shodě novější den', () => {
    expect(bestDay(new Map())).toBeNull();
    expect(bestDay(new Map([['2026-11-17', 40], ['2026-11-19', 40], ['2026-11-20', 10]]))).toEqual({ day: '2026-11-19', total: 40 });
  });
});

describe('jednotlivé série', () => {
  const at = (day: string, hour: number, value: number | null, deleted = false): Entry => ({
    ...entry(day, value, deleted), ts: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`
  });
  it('řadí série podle času zápisu a vynechává prosté i smazané záznamy', () => {
    const sets = setsByDay([at(MON, 18, 25), at(MON, 9, 20), at(MON, 12, null), at(MON, 20, 99, true)]);
    expect(sets.get(MON)?.map((x) => x.value)).toEqual([20, 25]);
  });
  it('najde poslední předchozí den se sériemi, dnešek ne', () => {
    const sets = setsByDay([at('2026-11-20', 9, 30), at('2026-11-23', 9, 30), at('2026-11-25', 9, 35)]);
    expect(previousSetDay(sets, '2026-11-25')).toBe('2026-11-23');
    expect(previousSetDay(sets, '2026-11-20')).toBeNull();
  });
});

describe('weeklySets', () => {
  it('rozdělí týden na jednotlivé série v pořadí dnů a zápisu', () => {
    const at = (day: string, hour: number, value: number): Entry => ({
      ...entry(day, value), ts: `${day}T${String(hour).padStart(2, '0')}:00:00.000Z`
    });
    const sets = setsByDay([at('2026-11-25', 18, 20), at('2026-11-23', 9, 30), at('2026-11-23', 8, 25), at('2026-11-17', 9, 40)]);
    const w = weeklySets(sets, '2026-11-26', 2);
    expect(w.map((x) => x.start)).toEqual(['2026-11-16', '2026-11-23']);
    expect(w[0].sets).toEqual([40]);
    expect(w[1].sets).toEqual([25, 30, 20]);
    expect(w[1].total).toBe(75);
  });
});
