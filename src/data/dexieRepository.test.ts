import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TILE_ID, DexieRepository } from './dexieRepository';
import { SCHEMA_VERSION } from '../domain/types';

let n = 0;
const fresh = () => new DexieRepository(`test-${n++}`);

describe('DexieRepository', () => {
  it('při prvním spuštění založí dlaždici Cvičení a podruhé ji nezdvojí', async () => {
    const repo = fresh();
    const a = await repo.ensureDefaultTiles();
    const b = await repo.ensureDefaultTiles();
    expect(a.map((t) => t.id)).toEqual(['tile-cviceni', 'tile-schuzky', 'tile-soustredeni', 'tile-drobnosti']);
    expect(b).toHaveLength(4);
    expect(a[0].id).toBe(DEFAULT_TILE_ID);
    expect(a[0].metric?.name).toBe('Kliky');
  });

  it('uloží záznam s lokálním dnem, časem a prázdným místem', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    const when = new Date(2026, 10, 22, 14, 32);
    const e = await repo.addEntry({ tileId: DEFAULT_TILE_ID, value: 20, now: when });
    expect(e.localDay).toBe('2026-11-22');
    expect(e.ts).toBe(when.toISOString());
    expect(e.place).toBeNull();
    expect(await repo.listEntries(DEFAULT_TILE_ID)).toHaveLength(1);
  });

  it('smazání je soft delete a jde vrátit; export obsahuje i smazané', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    const e = await repo.addEntry({ tileId: DEFAULT_TILE_ID, value: null });
    await repo.deleteEntry(e.id);
    expect(await repo.listEntries(DEFAULT_TILE_ID)).toHaveLength(0);
    const file = await repo.exportAll();
    expect(file.entries).toHaveLength(1);
    expect(file.entries[0].deletedAt).not.toBeNull();
    await repo.restoreEntry(e.id);
    expect(await repo.listEntries(DEFAULT_TILE_ID)).toHaveLength(1);
  });

  it('export nese verzi schématu a dlaždice', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    const file = await repo.exportAll();
    expect(file.schemaVersion).toBe(SCHEMA_VERSION);
    expect(file.tiles).toHaveLength(4);
    expect(() => new Date(file.exportedAt).toISOString()).not.toThrow();
  });
});

describe('migrace databáze', () => {
  it('v1 → v2: doplní týdenní cíle do existující dlaždice a zachová záznamy', async () => {
    const name = `migrate-${n++}`;
    // Databáze přesně v podobě, jak ji vytvořila verze 1.
    const Dexie = (await import('dexie')).default;
    const old = new Dexie(name);
    old.version(1).stores({ tiles: 'id', entries: 'id, tileId, localDay, [tileId+localDay]' });
    await old.table('tiles').add({
      id: 'tile-cviceni', type: 'yesno', title: 'Cvičení', direction: 'good',
      metric: { name: 'Kliky', unit: '×', step: 5 }, createdAt: 'a', updatedAt: 'a', deletedAt: null
    });
    await old.table('entries').add({
      id: 'e1', tileId: 'tile-cviceni', ts: '2026-11-22T10:00:00.000Z', localDay: '2026-11-22', value: 20, note: null,
      place: null, createdAt: 'a', updatedAt: 'a', deletedAt: null
    });
    old.close();

    const repo = new DexieRepository(name);
    const tiles = await repo.ensureDefaultTiles();
    expect(tiles[0].weeklyGoal).toBe(5);
    expect(tiles[0].metric?.weeklyGoal).toBe(3);
    expect(tiles[0].metric?.step).toBe(1); // v3 mění původní výchozí krok 5 na 1
    const entries = await repo.listEntries('tile-cviceni');
    expect(entries).toHaveLength(1);
    expect(entries[0].value).toBe(20);
  });

  it('v2 → v3: krok 5 se změní na 1, vlastní krok zůstane', async () => {
    const Dexie = (await import('dexie')).default;
    for (const [step, expected] of [[5, 1], [10, 10]] as const) {
      const name = `migrate-${n++}`;
      const old = new Dexie(name);
      old.version(1).stores({ tiles: 'id', entries: 'id, tileId, localDay, [tileId+localDay]' });
      old.version(2).stores({});
      await old.table('tiles').add({
        id: 'tile-cviceni', type: 'yesno', title: 'Cvičení', direction: 'good', weeklyGoal: 5,
        metric: { name: 'Kliky', unit: '×', step, weeklyGoal: 3 }, createdAt: 'a', updatedAt: 'a', deletedAt: null
      });
      old.close();
      const tiles = await new DexieRepository(name).ensureDefaultTiles();
      expect(tiles[0].metric?.step).toBe(expected);
      expect(tiles[0].metric?.weeklyGoal).toBe(3);
    }
  });

  it('nová instalace rovnou nese týdenní cíle', async () => {
    const tiles = await fresh().ensureDefaultTiles();
    expect(tiles[0].weeklyGoal).toBe(5);
    expect(tiles[0].metric?.weeklyGoal).toBe(3);
  });
});

describe('práce: nové dlaždice a časovač', () => {
  it('databázi s jen dlaždicí Cvičení (verze 3) doplní nové dlaždice a zachová záznamy', async () => {
    const Dexie = (await import('dexie')).default;
    const name = `migrate-${n++}`;
    const old = new Dexie(name);
    old.version(1).stores({ tiles: 'id', entries: 'id, tileId, localDay, [tileId+localDay]' });
    old.version(2).stores({});
    old.version(3).stores({});
    await old.table('tiles').add({
      id: 'tile-cviceni', type: 'yesno', title: 'Cvičení', direction: 'good', weeklyGoal: 5,
      metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 }, createdAt: 'a', updatedAt: 'a', deletedAt: null
    });
    await old.table('entries').add({
      id: 'e1', tileId: 'tile-cviceni', ts: '2026-11-22T10:00:00.000Z', localDay: '2026-11-22', value: 20, note: null,
      place: null, createdAt: 'a', updatedAt: 'a', deletedAt: null
    });
    old.close();
    const repo = new DexieRepository(name);
    const tiles = await repo.ensureDefaultTiles();
    expect(tiles.map((t) => t.id)).toEqual(['tile-cviceni', 'tile-schuzky', 'tile-soustredeni', 'tile-drobnosti']);
    expect(tiles[0].runningSince).toBeNull();
    expect(tiles[0].metric?.weeklyGoal).toBe(3);
    expect(await repo.listEntries('tile-cviceni')).toHaveLength(1);
  });

  it('časovač se dá spustit a zrušit a stav přežije nové otevření databáze', async () => {
    const name = `timer-${n++}`;
    const repo = new DexieRepository(name);
    await repo.ensureDefaultTiles();
    await repo.setRunningSince('tile-soustredeni', '2026-12-01T08:00:00.000Z');
    const reopened = new DexieRepository(name);
    expect((await reopened.ensureDefaultTiles()).find((t) => t.id === 'tile-soustredeni')?.runningSince).toBe('2026-12-01T08:00:00.000Z');
    await reopened.setRunningSince('tile-soustredeni', null);
    expect((await reopened.ensureDefaultTiles()).find((t) => t.id === 'tile-soustredeni')?.runningSince).toBeNull();
  });

  it('záznam délky se uloží do dne, kdy skončil', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    const end = new Date(2026, 11, 1, 10, 15);
    const e = await repo.addEntry({ tileId: 'tile-schuzky', value: 45, now: end });
    expect(e.localDay).toBe('2026-12-01');
    expect(e.value).toBe(45);
  });
});
