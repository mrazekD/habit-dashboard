import type { Entry, ExportFile, Tile } from '../domain/types';

/**
 * Jediné místo, kudy aplikace sahá na data. Lokálně ho implementuje IndexedDB,
 * později serverová databáze se synchronizací, bez zásahu do UI.
 */
export interface Repository {
  /** Vrátí dlaždice, nebo je při prvním spuštění založí. */
  ensureDefaultTiles(): Promise<Tile[]>;
  listEntries(tileId: string): Promise<Entry[]>;
  addEntry(input: { tileId: string; value: number | null; note?: string | null; now?: Date }): Promise<Entry>;
  /** Soft delete: záznam zůstane v databázi a v exportu s `deletedAt`. */
  deleteEntry(id: string): Promise<void>;
  /** Vrátí smazaný záznam (pro "Zpět"). */
  restoreEntry(id: string): Promise<void>;
  exportAll(): Promise<ExportFile>;
}
