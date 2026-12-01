import type { Tile } from './types';

export const TILE_IDS = {
  cviceni: 'tile-cviceni',
  schuzky: 'tile-schuzky',
  soustredeni: 'tile-soustredeni',
  drobnosti: 'tile-drobnosti'
} as const;

/** Dlaždice, které aplikace sama založí, pokud v databázi chybí. */
export function defaultTiles(now: string): Tile[] {
  const base = { weeklyGoal: null, metric: null, runningSince: null, createdAt: now, updatedAt: now, deletedAt: null };
  return [
    {
      ...base, id: TILE_IDS.cviceni, type: 'yesno', title: 'Cvičení', direction: 'good', weeklyGoal: 5,
      metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 }
    },
    { ...base, id: TILE_IDS.schuzky, type: 'duration', title: 'Schůzky', direction: 'bad' },
    { ...base, id: TILE_IDS.soustredeni, type: 'timer', title: 'Soustředění', direction: 'good' },
    { ...base, id: TILE_IDS.drobnosti, type: 'counter', title: 'Drobnosti', direction: 'bad' }
  ];
}
