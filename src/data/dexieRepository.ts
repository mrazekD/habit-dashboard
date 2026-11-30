import Dexie, { type EntityTable } from 'dexie';
import { dayKey } from '../domain/stats';
import { SCHEMA_VERSION, type Entry, type ExportFile, type Tile } from '../domain/types';
import { newId } from './id';
import type { Repository } from './repository';

class HabitDb extends Dexie {
  tiles!: EntityTable<Tile, 'id'>;
  entries!: EntityTable<Entry, 'id'>;

  constructor(name = 'habit-dashboard') {
    super(name);
    // Verze Dexie je číslo schématu úložiště; změny struktury přidávej jako novou verzi s upgrade().
    this.version(1).stores({
      tiles: 'id',
      entries: 'id, tileId, localDay, [tileId+localDay]'
    });
  }
}

export const DEFAULT_TILE_ID = 'tile-cviceni';

export class DexieRepository implements Repository {
  private db: HabitDb;

  constructor(dbName?: string) {
    this.db = new HabitDb(dbName);
  }

  async ensureDefaultTiles(): Promise<Tile[]> {
    const existing = await this.db.tiles.toArray();
    if (existing.length > 0) return existing.filter((t) => t.deletedAt === null);
    const now = new Date().toISOString();
    const tile: Tile = {
      id: DEFAULT_TILE_ID,
      type: 'yesno',
      title: 'Cvičení',
      direction: 'good',
      metric: { name: 'Kliky', unit: '×', step: 5 },
      createdAt: now,
      updatedAt: now,
      deletedAt: null
    };
    await this.db.tiles.add(tile);
    return [tile];
  }

  async listEntries(tileId: string): Promise<Entry[]> {
    return this.db.entries.where('tileId').equals(tileId).filter((e) => e.deletedAt === null).toArray();
  }

  async addEntry(input: { tileId: string; value: number | null; note?: string | null; now?: Date }): Promise<Entry> {
    const when = input.now ?? new Date();
    const iso = new Date().toISOString();
    const entry: Entry = {
      id: newId(),
      tileId: input.tileId,
      ts: when.toISOString(),
      localDay: dayKey(when),
      value: input.value,
      note: input.note ?? null,
      place: null,
      createdAt: iso,
      updatedAt: iso,
      deletedAt: null
    };
    await this.db.entries.add(entry);
    return entry;
  }

  async deleteEntry(id: string): Promise<void> {
    const iso = new Date().toISOString();
    await this.db.entries.update(id, { deletedAt: iso, updatedAt: iso });
  }

  async restoreEntry(id: string): Promise<void> {
    await this.db.entries.update(id, { deletedAt: null, updatedAt: new Date().toISOString() });
  }

  async exportAll(): Promise<ExportFile> {
    const [tiles, entries] = await Promise.all([this.db.tiles.toArray(), this.db.entries.toArray()]);
    return { schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), tiles, entries };
  }
}
