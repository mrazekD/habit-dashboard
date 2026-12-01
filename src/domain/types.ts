/** Verze schématu exportovaných dat a lokální databáze. Zvyšuj při každé nekompatibilní změně. */
export const SCHEMA_VERSION = 4;

/**
 * yesno: ano/ne denně s volitelnými sériemi (cvičení)
 * duration: jednorázové zápisy délky v minutách (schůzky)
 * timer: start/stop, výsledkem je záznam s minutami (soustředění)
 * counter: každé klepnutí je jeden záznam s hodnotou 1 (drobnosti)
 */
export type TileType = 'yesno' | 'duration' | 'timer' | 'counter';

export interface MetricConfig {
  /** Název sledované veličiny, např. "Kliky". */
  name: string;
  unit: string;
  /** O kolik opakování mění tlačítka plus a mínus. */
  step: number;
  /** Kolik dní v týdnu má mít veličina záznam, aby byl týden splněn. null = bez týdenního cíle. */
  weeklyGoal: number | null;
}

export interface Tile {
  id: string;
  type: TileType;
  title: string;
  direction: 'good' | 'bad';
  /** Volitelná číselná veličina u dlaždice (např. opakování kliků). */
  metric: MetricConfig | null;
  /** Kolik dní v týdnu (po–ne) má být dlaždice splněná, aby byl týden splněn. null = bez týdenního cíle. */
  weeklyGoal: number | null;
  /** Čas spuštění běžícího časovače (ISO), jinak null. Jen u typu timer. */
  runningSince: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Entry {
  id: string;
  tileId: string;
  /** Okamžik záznamu, ISO 8601 v UTC. */
  ts: string;
  /** Lokální den záznamu (YYYY-MM-DD) v čase zápisu. Stabilní při cestování mezi časovými pásmy. */
  localDay: string;
  /** Počet opakování (série), nebo null pro prosté "dnes splněno". */
  value: number | null;
  note: string | null;
  /** Rezervováno pro místo záznamu. V MVP vždy null. */
  place: null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ExportFile {
  schemaVersion: number;
  exportedAt: string;
  tiles: Tile[];
  entries: Entry[];
}
