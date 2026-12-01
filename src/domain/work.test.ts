import { describe, expect, it } from 'vitest';
import { countByDay, dayBreakdown, elapsedMinutes, formatHm, minutesByDay, workWeek } from './work';
import type { Entry } from './types';

const e = (localDay: string, value: number | null, deleted = false): Entry => ({
  id: Math.random().toString(36), tileId: 't', ts: localDay + 'T10:00:00.000Z', localDay, value, note: null, place: null,
  createdAt: '', updatedAt: '', deletedAt: deleted ? 'x' : null
});

describe('formatHm', () => {
  it('převádí minuty na h:mm', () => {
    expect(formatHm(195)).toBe('3:15');
    expect(formatHm(5)).toBe('0:05');
    expect(formatHm(0)).toBe('0:00');
    expect(formatHm(-3)).toBe('0:00');
  });
});

describe('minutesByDay / countByDay', () => {
  it('sčítá minuty a počty a ignoruje smazané záznamy', () => {
    const items = [e('2026-12-01', 45), e('2026-12-01', 30), e('2026-12-01', 99, true), e('2026-12-02', 15)];
    expect(minutesByDay(items).get('2026-12-01')).toBe(75);
    expect(countByDay(items).get('2026-12-01')).toBe(2);
    expect(countByDay(items).get('2026-12-02')).toBe(1);
  });
});

describe('dayBreakdown', () => {
  it('rozdělí 8hodinový den a procenta dají 100', () => {
    const b = dayBreakdown(195, 70);
    expect(b.other).toBe(480 - 195 - 70);
    expect(b.meetPct + b.focusPct + b.otherPct).toBe(100);
    expect(b.total).toBe(480);
  });
  it('při delší práci než 8 h se den prodlouží a ostatní je 0', () => {
    const b = dayBreakdown(300, 300);
    expect(b.total).toBe(600);
    expect(b.other).toBe(0);
    expect(b.otherPct).toBe(0);
  });
  it('prázdný den je celý ostatní', () => {
    const b = dayBreakdown(0, 0);
    expect(b.otherPct).toBe(100);
  });
});

describe('workWeek / elapsedMinutes', () => {
  it('vrátí pondělí až neděli týdne s hodnotami', () => {
    const w = workWeek(new Map([['2026-12-01', 60]]), new Map([['2026-12-02', 30]]), new Map(), '2026-12-02');
    expect(w.map((d) => d.day)[0]).toBe('2026-11-30');
    expect(w).toHaveLength(7);
    expect(w[1].meet).toBe(60);
    expect(w[2].focus).toBe(30);
  });
  it('minuty se zaokrouhlí a jsou nejméně 1', () => {
    expect(elapsedMinutes('2026-12-01T08:00:00.000Z', new Date('2026-12-01T08:25:20.000Z'))).toBe(25);
    expect(elapsedMinutes('2026-12-01T08:00:00.000Z', new Date('2026-12-01T08:00:10.000Z'))).toBe(1);
  });
});
