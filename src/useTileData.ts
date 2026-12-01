import { useCallback, useEffect, useState } from 'react';
import type { Repository } from './data/repository';
import type { Entry, Tile } from './domain/types';

export interface AppData {
  tiles: Tile[];
  /** Aktivní záznamy podle id dlaždice. */
  entries: Record<string, Entry[]>;
  loaded: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/** Načte všechny dlaždice a jejich záznamy; po každé změně se volá reload(). */
export function useAppData(repo: Repository): AppData {
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [entries, setEntries] = useState<Record<string, Entry[]>>({});
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const list = await repo.ensureDefaultTiles();
      const pairs = await Promise.all(list.map(async (t) => [t.id, await repo.listEntries(t.id)] as const));
      setTiles(list);
      setEntries(Object.fromEntries(pairs));
      setError(null);
      setLoaded(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [repo]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { tiles, entries, loaded, error, reload };
}
