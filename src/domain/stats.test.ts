import { describe, expect, it } from 'vitest';
import { addDays, doneDays, lastDays, repsByDay, repsProgress, streak } from './stats';
import type { Entry } from './types';

function entry(localDay: string, value: number | null = null, deleted = false): Entry {
  return {
    id: Math.random().toString(36), tileId: 't', ts: localDay + 'T10:00:00.000Z', localDay, value, note: null, place: null,
    createdAt: '', updatedAt: '', deletedAt: deleted ? 'x' : null
  };
}

describe('addDays / lastDays', () => {
  it('přechází přes hranici měsíce a roku', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('vrací dny od nejstaršího po dnešek', () => {
    expect(lastDays('2026-11-22', 3)).toEqual(['2026-11-20', '2026-11-21', '2026-11-22']);
  });
  it('přečká přechod na letní čas', () => {
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-25', -1)).toBe('2026-10-24');
  });
});

describe('streak', () => {
  const today = '2026-11-22';
  it('je 0 bez záznamů', () => expect(streak(new Set(), today)).toBe(0));
  it('počítá dnešek', () => expect(streak(new Set(['2026-11-22', '2026-11-21', '2026-11-20']), today)).toBe(3));
  it('přežije, když dnes ještě nic není, ale včera bylo', () => {
    expect(streak(new Set(['2026-11-21', '2026-11-20']), today)).toBe(2);
  });
  it('přeruší mezera včera i dnes', () => {
    expect(streak(new Set(['2026-11-20', '2026-11-19']), today)).toBe(0);
  });
  it('ignoruje smazané záznamy', () => {
    expect(streak(doneDays([entry('2026-11-22', null, true), entry('2026-11-21')]), today)).toBe(1);
  });
});

describe('repsByDay / repsProgress', () => {
  const today = '2026-11-22';
  it('sčítá série za den a ignoruje prosté záznamy i smazané', () => {
    const m = repsByDay([entry(today, 10), entry(today, 15), entry(today, null), entry(today, 99, true)]);
    expect(m.get(today)).toBe(25);
  });
  it('porovná posledních 7 dní s předchozími 7', () => {
    const reps = new Map<string, number>();
    for (const d of lastDays(today, 7)) reps.set(d, 20);
    for (const d of lastDays(addDays(today, -7), 7)) reps.set(d, 10);
    const p = repsProgress(reps, today);
    expect(p.last7).toBe(140);
    expect(p.prev7).toBe(70);
    expect(p.deltaPct).toBe(100);
    expect(p.todayTotal).toBe(20);
  });
  it('bez předchozího týdne nemá srovnání', () => {
    const p = repsProgress(new Map([[today, 30]]), today);
    expect(p.deltaPct).toBeNull();
    expect(p.bestDay).toEqual({ day: today, total: 30 });
  });
  it('bez dat nemá nejlepší den', () => expect(repsProgress(new Map(), today).bestDay).toBeNull());
});
