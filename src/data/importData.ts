import { SCHEMA_VERSION, type Entry, type ExportFile, type Tile } from '../domain/types';
import { migrateTile, type LooseTile } from './migrations';

export class ImportError extends Error {}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function isObj(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}
const isStr = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const isIso = (x: unknown): x is string => typeof x === 'string' && !Number.isNaN(Date.parse(x));

function parseEntry(raw: unknown, i: number): Entry {
  const where = `záznam č. ${i + 1}`;
  if (!isObj(raw)) throw new ImportError(`Soubor je poškozený: ${where} není objekt.`);
  if (!isStr(raw.id)) throw new ImportError(`Soubor je poškozený: ${where} nemá id.`);
  if (!isStr(raw.tileId)) throw new ImportError(`Soubor je poškozený: ${where} nemá dlaždici.`);
  if (!isIso(raw.ts)) throw new ImportError(`Soubor je poškozený: ${where} má neplatný čas.`);
  if (typeof raw.localDay !== 'string' || !DAY.test(raw.localDay)) throw new ImportError(`Soubor je poškozený: ${where} má neplatný den.`);
  if (raw.value !== null && (typeof raw.value !== 'number' || !Number.isFinite(raw.value))) {
    throw new ImportError(`Soubor je poškozený: ${where} má neplatnou hodnotu.`);
  }
  const created = isIso(raw.createdAt) ? raw.createdAt : raw.ts;
  return {
    id: raw.id,
    tileId: raw.tileId,
    ts: raw.ts,
    localDay: raw.localDay,
    value: raw.value as number | null,
    note: typeof raw.note === 'string' ? raw.note : null,
    place: null,
    createdAt: created,
    updatedAt: isIso(raw.updatedAt) ? raw.updatedAt : created,
    deletedAt: isIso(raw.deletedAt) ? raw.deletedAt : null
  };
}

/**
 * Přečte exportní soubor, zkontroluje ho a převede ze starší verze schématu na aktuální.
 * Soubor z novější verze aplikace odmítne, aby se data nepoškodila.
 */
export function parseImport(text: string): ExportFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ImportError('Soubor není platný JSON.');
  }
  if (!isObj(data) || typeof data.schemaVersion !== 'number' || !Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) {
    throw new ImportError('Soubor nevypadá jako export z této aplikace.');
  }
  if (data.schemaVersion > SCHEMA_VERSION) {
    throw new ImportError(`Soubor je z novější verze aplikace (schéma ${data.schemaVersion}). Aktualizuj aplikaci a zkus to znovu.`);
  }
  if (!Array.isArray(data.tiles) || !Array.isArray(data.entries)) {
    throw new ImportError('Soubor nevypadá jako export z této aplikace.');
  }
  const tiles = data.tiles.map((t, i) => {
    if (!isObj(t) || !isStr(t.id) || !isStr(t.title)) throw new ImportError(`Soubor je poškozený: dlaždice č. ${i + 1}.`);
    return migrateTile(t as LooseTile, data.schemaVersion as number);
  });
  const entries = data.entries.map(parseEntry);
  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: isIso(data.exportedAt) ? data.exportedAt : new Date().toISOString(),
    tiles: tiles as Tile[],
    entries
  };
}
