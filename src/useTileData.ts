import { useCallback, useEffect, useState } from 'react';
import type { Repository } from './data/repository';
import type { Entry, Tile } from './domain/types';

export interface TileData {
  tile: Tile | null;
  entries: Entry[];
  error: string | null;
  reload: () => Promise<void>;
}

/** Načte první dlaždici a její záznamy; po každé změně se volá reload(). */
export function useTileData(repo: Repository): TileData {
  const [tile, setTile] = useState<Tile | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const tiles = await repo.ensureDefaultTiles();
      const t = tiles[0] ?? null;
      setTile(t);
      setEntries(t ? await repo.listEntries(t.id) : []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [repo]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { tile, entries, error, reload };
}
