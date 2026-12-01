import type { Entry, ExportFile, Tile } from '../domain/types';

export interface ImportResult {
  tilesAdded: number;
  entriesAdded: number;
  entriesUpdated: number;
  /** Záznamy, které už v databázi jsou (stejné nebo novější). */
  entriesSkipped: number;
}

/**
 * Jediné místo, kudy aplikace sahá na data. Lokálně ho implementuje IndexedDB,
 * později serverová databáze se synchronizací, bez zásahu do UI.
 */
export interface Repository {
  /** Vrátí dlaždice a založí ty výchozí, které v databázi chybí. */
  ensureDefaultTiles(): Promise<Tile[]>;
  listEntries(tileId: string): Promise<Entry[]>;
  /** Nastaví nebo zruší čas spuštění časovače dlaždice. */
  setRunningSince(tileId: string, iso: string | null): Promise<void>;
  addEntry(input: { tileId: string; value: number | null; note?: string | null; now?: Date }): Promise<Entry>;
  /** Soft delete: záznam zůstane v databázi a v exportu s `deletedAt`. */
  deleteEntry(id: string): Promise<void>;
  /** Vrátí smazaný záznam (pro "Zpět"). */
  restoreEntry(id: string): Promise<void>;
  exportAll(): Promise<ExportFile>;
  /**
   * Přidá data ze souboru, nic nemaže. Dlaždice, které už existují, se nepřepisují.
   * Záznam se stejným id se přepíše jen tehdy, je-li ve souboru novější (`updatedAt`).
   */
  importAll(file: ExportFile): Promise<ImportResult>;
}
