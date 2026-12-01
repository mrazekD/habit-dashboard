import { SCHEMA_VERSION, type Tile } from '../domain/types';

/** Dlaždice v podobě, jakou mohl uložit starší soubor nebo databáze. */
export type LooseTile = Partial<Tile> & { id: string; metric?: (Partial<NonNullable<Tile['metric']>> & { step?: number }) | null };

/** v1 → v2: týdenní cíle (cvičení 5 dní v týdnu, kliky 3 dny v týdnu). */
export function tileV1toV2<T extends LooseTile>(t: T): T {
  if (t.weeklyGoal === undefined) t.weeklyGoal = t.id === 'tile-cviceni' ? 5 : null;
  if (t.metric && t.metric.weeklyGoal === undefined) t.metric.weeklyGoal = t.id === 'tile-cviceni' ? 3 : null;
  return t;
}

/** v2 → v3: původní výchozí krok 5 se mění na 1, vlastní krok zůstává. */
export function tileV2toV3<T extends LooseTile>(t: T): T {
  if (t.metric && t.metric.step === 5) t.metric.step = 1;
  return t;
}

/** v3 → v4: běžící časovač (runningSince). */
export function tileV3toV4<T extends LooseTile>(t: T): T {
  if (t.runningSince === undefined) t.runningSince = null;
  return t;
}

/** Převede dlaždici ze souboru verze `from` na aktuální schéma. */
export function migrateTile(t: LooseTile, from: number): Tile {
  if (from < 2) tileV1toV2(t);
  if (from < 3) tileV2toV3(t);
  if (from < 4) tileV3toV4(t);
  if (from > SCHEMA_VERSION) throw new Error(`Neznámá verze schématu ${from}`);
  return t as Tile;
}
