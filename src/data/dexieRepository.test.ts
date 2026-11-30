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
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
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
    expect(file.tiles).toHaveLength(1);
    expect(() => new Date(file.exportedAt).toISOString()).not.toThrow();
  });
});
