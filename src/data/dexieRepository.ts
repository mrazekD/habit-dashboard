import Dexie, { type EntityTable } from 'dexie';
import { dayKey } from '../domain/stats';
import { SCHEMA_VERSION, type Entry, type ExportFile, type Tile } from '../domain/types';
import { newId } from './id';
import { tileV1toV2, tileV2toV3 } from './migrations';
import type { ImportResult, Repository } from './repository';

class HabitDb extends Dexie {
  tiles!: EntityTable<Tile, 'id'>;
  entries!: EntityTable<Entry, 'id'>;

  constructor(name = 'habit-dashboard') {
    super(name);
    // Starou verzi nikdy nepřepisuj. Každá změna dat je nová verze s upgrade().
    this.version(1).stores({
      tiles: 'id',
      entries: 'id, tileId, localDay, [tileId+localDay]'
    });
    // v2: týdenní cíle (cvičení 5 dní v týdnu, kliky 3 dny v týdnu).
    this.version(2)
      .stores({})
      .upgrade((tx) => tx.table('tiles').toCollection().modify((t) => void tileV1toV2(t)));
    // v3: tlačítka plus a mínus přidávají po jednom.
    this.version(3)
      .stores({})
      .upgrade((tx) => tx.table('tiles').toCollection().modify((t) => void tileV2toV3(t)));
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
      weeklyGoal: 5,
      metric: { name: 'Kliky', unit: '×', step: 1, weeklyGoal: 3 },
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

  async importAll(file: ExportFile): Promise<ImportResult> {
    const result: ImportResult = { tilesAdded: 0, entriesAdded: 0, entriesUpdated: 0, entriesSkipped: 0 };
    await this.db.transaction('rw', this.db.tiles, this.db.entries, async () => {
      for (const tile of file.tiles) {
        if (!(await this.db.tiles.get(tile.id))) {
          await this.db.tiles.add(tile);
          result.tilesAdded += 1;
        }
      }
      for (const entry of file.entries) {
        const existing = await this.db.entries.get(entry.id);
        if (!existing) {
          await this.db.entries.add(entry);
          result.entriesAdded += 1;
        } else if (entry.updatedAt > existing.updatedAt) {
          await this.db.entries.put(entry);
          result.entriesUpdated += 1;
        } else {
          result.entriesSkipped += 1;
        }
      }
    });
    return result;
  }
}
