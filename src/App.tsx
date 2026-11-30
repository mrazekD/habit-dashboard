import { useEffect, useRef, useState } from 'react';
import { ExerciseTile } from './components/ExerciseTile';
import type { Repository } from './data/repository';
import { dayKey } from './domain/stats';
import { downloadExport } from './exportData';
import { useTileData } from './useTileData';

interface Toast {
  text: string;
  undo: () => Promise<void>;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

export function App({ repo }: { repo: Repository }) {
  const { tile, entries, error, reload } = useTileData(repo);
  const [toast, setToast] = useState<Toast | null>(null);
  const [today, setToday] = useState(() => dayKey(new Date()));
  const timer = useRef<number | undefined>(undefined);

  // Po půlnoci a po návratu do aplikace přepočítat "dnes".
  useEffect(() => {
    const refresh = () => setToday(dayKey(new Date()));
    document.addEventListener('visibilitychange', refresh);
    const id = window.setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(id);
    };
  }, []);

  if (error) return <main className="app"><p role="alert" className="error">Data se nepodařilo načíst: {error}</p></main>;
  if (!tile) return <main className="app"><p className="muted">Načítám…</p></main>;

  async function record(value: number | null, label: string) {
    if (!tile) return;
    const now = new Date();
    const entry = await repo.addEntry({ tileId: tile.id, value, now });
    await reload();
    showToast(`${label} · ${formatTime(now)}`, () => repo.deleteEntry(entry.id));
  }

  function showToast(text: string, undo: () => Promise<void>) {
    window.clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = window.setTimeout(() => setToast(null), 6000);
  }

  async function undo() {
    if (!toast) return;
    await toast.undo();
    setToast(null);
    await reload();
  }

  async function deleteSet(id: string) {
    await repo.deleteEntry(id);
    await reload();
    showToast('Série smazána', () => repo.restoreEntry(id));
  }

  async function exportData() {
    downloadExport(await repo.exportAll());
  }

  return (
    <main className="app">
      <header className="app-head">
        <h1>Dnes</h1>
        <span className="muted">
          {new Date().toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric' })}
        </span>
      </header>

      <ExerciseTile
        tile={tile}
        entries={entries}
        today={today}
        onMarkDone={() => void record(null, 'Cvičení splněno')}
        onDeleteSet={(id) => void deleteSet(id)}
        onAddReps={(v) => void record(v, `${tile.metric?.name ?? 'Série'} ${v} ${tile.metric?.unit ?? ''}`.trim())}
      />

      <button className="btn-export" onClick={() => void exportData()}>
        Exportovat data (JSON)
      </button>

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          <button onClick={() => void undo()}>Zpět</button>
        </div>
      )}
    </main>
  );
}
