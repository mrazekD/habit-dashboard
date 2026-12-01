import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_TILE_ID, DexieRepository } from './dexieRepository';
import { ImportError, parseImport } from './importData';
import { SCHEMA_VERSION, type Entry } from '../domain/types';

let n = 0;
const fresh = () => new DexieRepository(`import-${n++}`);

const entry = (id: string, over: Partial<Entry> = {}): Entry => ({
  id, tileId: DEFAULT_TILE_ID, ts: '2026-11-23T17:30:00.000Z', localDay: '2026-11-23', value: 10, note: null, place: null,
  createdAt: '2026-11-23T17:30:00.000Z', updatedAt: '2026-11-23T17:30:00.000Z', deletedAt: null, ...over
});

const fileV = (schemaVersion: number, tile: object, entries: unknown[] = [entry('e1')]) =>
  JSON.stringify({ schemaVersion, exportedAt: '2026-11-30T10:00:00.000Z', tiles: [tile], entries });

const baseTile = { id: DEFAULT_TILE_ID, type: 'yesno', title: 'Cvičení', direction: 'good', createdAt: 'a', updatedAt: 'a', deletedAt: null };

describe('parseImport', () => {
  it('převede soubor verze 1 na aktuální schéma', () => {
    const f = parseImport(fileV(1, { ...baseTile, metric: { name: 'Kliky', unit: '×', step: 5 } }));
    expect(f.schemaVersion).toBe(SCHEMA_VERSION);
    expect(f.tiles[0].weeklyGoal).toBe(5);
    expect(f.tiles[0].metric).toEqual({ name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 });
  });
  it('soubor verze 2 dostane jen krok 1 a zachová vlastní týdenní cíl', () => {
    const f = parseImport(fileV(2, { ...baseTile, weeklyGoal: 4, metric: { name: 'Kliky', unit: '×', step: 5, weeklyGoal: 2 } }));
    expect(f.tiles[0].weeklyGoal).toBe(4);
    expect(f.tiles[0].metric).toEqual({ name: 'Kliky', unit: '×', step: 1, weeklyGoal: 2 });
  });
  it('soubor verze 3 dostane runningSince null', () => {
    const f = parseImport(fileV(3, { ...baseTile, weeklyGoal: 5, metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 } }));
    expect(f.tiles[0].runningSince).toBeNull();
  });
  it('soubor aktuální verze projde beze změny', () => {
    const tile = { ...baseTile, weeklyGoal: 5, runningSince: null, metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 } };
    expect(parseImport(fileV(SCHEMA_VERSION, tile)).tiles[0]).toEqual(tile);
  });
  it('odmítne soubor z novější verze a nic nemění', () => {
    expect(() => parseImport(fileV(SCHEMA_VERSION + 1, baseTile))).toThrow(/novější verze/);
  });
  it('odmítne rozbitý JSON, cizí soubor a vadný záznam', () => {
    expect(() => parseImport('{')).toThrow(ImportError);
    expect(() => parseImport('{"foo":1}')).toThrow(/nevypadá/);
    expect(() => parseImport(fileV(SCHEMA_VERSION, baseTile, [entry('x', { localDay: '23.11.2026' })]))).toThrow(/neplatný den/);
    expect(() => parseImport(fileV(SCHEMA_VERSION, baseTile, [entry('x', { value: 'a' as unknown as number })]))).toThrow(/hodnotu/);
  });
});

describe('DexieRepository.importAll', () => {
  const tile = { ...baseTile, weeklyGoal: 5, runningSince: null, metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 } };

  it('přidá záznamy a podruhé je nezdvojí', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    const file = parseImport(fileV(SCHEMA_VERSION, tile, [entry('a'), entry('b', { value: 8 })]));
    const first = await repo.importAll(file);
    expect(first).toMatchObject({ tilesAdded: 0, entriesAdded: 2, entriesUpdated: 0, entriesSkipped: 0 });
    const second = await repo.importAll(file);
    expect(second).toMatchObject({ entriesAdded: 0, entriesSkipped: 2 });
    expect(await repo.listEntries(DEFAULT_TILE_ID)).toHaveLength(2);
  });

  it('nepřepíše novější záznam v databázi starším ze souboru', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    await repo.importAll(parseImport(fileV(SCHEMA_VERSION, tile, [entry('a', { value: 10, updatedAt: '2026-11-25T00:00:00.000Z' })])));
    const r = await repo.importAll(parseImport(fileV(SCHEMA_VERSION, tile, [entry('a', { value: 99, updatedAt: '2026-11-24T00:00:00.000Z' })])));
    expect(r.entriesSkipped).toBe(1);
    expect((await repo.listEntries(DEFAULT_TILE_ID))[0].value).toBe(10);
  });

  it('novější záznam ze souboru přepíše starší v databázi', async () => {
    const repo = fresh();
    await repo.ensureDefaultTiles();
    await repo.importAll(parseImport(fileV(SCHEMA_VERSION, tile, [entry('a', { value: 10, updatedAt: '2026-11-24T00:00:00.000Z' })])));
    const r = await repo.importAll(parseImport(fileV(SCHEMA_VERSION, tile, [entry('a', { value: 12, updatedAt: '2026-11-25T00:00:00.000Z' })])));
    expect(r.entriesUpdated).toBe(1);
    expect((await repo.listEntries(DEFAULT_TILE_ID))[0].value).toBe(12);
  });

  it('do prázdné databáze přidá i dlaždici, existující dlaždici nepřepíše', async () => {
    const empty = fresh();
    const r = await empty.importAll(parseImport(fileV(SCHEMA_VERSION, tile)));
    expect(r.tilesAdded).toBe(1);
    const existing = fresh();
    await existing.ensureDefaultTiles();
    const custom = { ...tile, weeklyGoal: 6 };
    const r2 = await existing.importAll(parseImport(fileV(SCHEMA_VERSION, custom)));
    expect(r2.tilesAdded).toBe(0);
    expect((await existing.ensureDefaultTiles())[0].weeklyGoal).toBe(5);
  });

  it('export a zpětný import dá stejná data', async () => {
    const a = fresh();
    await a.ensureDefaultTiles();
    await a.addEntry({ tileId: DEFAULT_TILE_ID, value: 20 });
    await a.addEntry({ tileId: DEFAULT_TILE_ID, value: null });
    const b = fresh();
    const r = await b.importAll(parseImport(JSON.stringify(await a.exportAll())));
    expect(r.entriesAdded).toBe(2);
    expect(await b.listEntries(DEFAULT_TILE_ID)).toHaveLength(2);
  });
});
