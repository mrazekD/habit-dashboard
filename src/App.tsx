import { useEffect, useRef, useState } from 'react';
import { ExerciseTile } from './components/ExerciseTile';
import { WorkView } from './components/WorkView';
import type { Repository } from './data/repository';
import { ImportError, parseImport } from './data/importData';
import { dayKey } from './domain/stats';
import { TILE_IDS } from './domain/tiles';
import type { Tile } from './domain/types';
import { elapsedMinutes } from './domain/work';
import { downloadExport } from './exportData';
import { useAppData } from './useTileData';

interface Toast {
  text: string;
  undo: () => Promise<void>;
}

type Tab = 'cviceni' | 'prace';
const TAB_KEY = 'zvyky-tab';
/** Časovač, který někdo zapomněl vypnout, se zapíše nejvýše takto dlouhý. */
const MAX_TIMER_MIN = 8 * 60;

function readTab(): Tab {
  try {
    return localStorage.getItem(TAB_KEY) === 'prace' ? 'prace' : 'cviceni';
  } catch {
    return 'cviceni';
  }
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

export function App({ repo }: { repo: Repository }) {
  const { tiles, entries, loaded, error, reload } = useAppData(repo);
  const [toast, setToast] = useState<Toast | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [tab, setTab] = useState<Tab>(readTab);
  const [importMsg, setImportMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const fileInput = useRef<HTMLInputElement>(null);
  const today = dayKey(now);

  // Čas se obnovuje každých 30 s a po návratu do aplikace (po půlnoci se přepočítá "dnes", běžící časovač tiká).
  useEffect(() => {
    const refresh = () => setNow(new Date());
    document.addEventListener('visibilitychange', refresh);
    const id = window.setInterval(refresh, 30_000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(id);
    };
  }, []);

  function chooseTab(t: Tab) {
    setTab(t);
    try {
      localStorage.setItem(TAB_KEY, t);
    } catch {
      /* bez uložení se vybraný tab jen nepamatuje */
    }
  }

  function showToast(text: string, undo: () => Promise<void>) {
    window.clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = window.setTimeout(() => setToast(null), 6000);
  }

  async function add(tileId: string, value: number | null, label: string) {
    const when = new Date();
    const entry = await repo.addEntry({ tileId, value, now: when });
    await reload();
    showToast(`${label} · ${formatTime(when)}`, () => repo.deleteEntry(entry.id));
  }

  async function remove(id: string, label: string) {
    await repo.deleteEntry(id);
    await reload();
    showToast(`${label} smazáno`, () => repo.restoreEntry(id));
  }

  async function toggleTimer(tile: Tile) {
    const start = tile.runningSince;
    if (start) {
      const when = new Date();
      const minutes = Math.min(MAX_TIMER_MIN, elapsedMinutes(start, when));
      const entry = await repo.addEntry({ tileId: tile.id, value: minutes, now: when });
      await repo.setRunningSince(tile.id, null);
      await reload();
      showToast(`${tile.title} ${minutes} min`, async () => {
        await repo.deleteEntry(entry.id);
        await repo.setRunningSince(tile.id, start);
      });
    } else {
      await repo.setRunningSince(tile.id, new Date().toISOString());
      await reload();
      showToast(`${tile.title} spuštěno · ${formatTime(new Date())}`, () => repo.setRunningSince(tile.id, null));
    }
  }

  async function undo() {
    if (!toast) return;
    await toast.undo();
    setToast(null);
    await reload();
  }

  async function importFile(file: File) {
    try {
      const result = await repo.importAll(parseImport(await file.text()));
      await reload();
      const parts = [`přidáno záznamů: ${result.entriesAdded}`];
      if (result.entriesUpdated) parts.push(`aktualizováno: ${result.entriesUpdated}`);
      if (result.entriesSkipped) parts.push(`už existovalo: ${result.entriesSkipped}`);
      setImportMsg({ ok: true, text: `Import hotový, ${parts.join(', ')}.` });
    } catch (e) {
      setImportMsg({ ok: false, text: e instanceof ImportError ? e.message : 'Import se nepovedl, data zůstala beze změny.' });
    }
  }

  async function exportData() {
    downloadExport(await repo.exportAll());
  }

  if (error) return <main className="app"><p role="alert" className="error">Data se nepodařilo načíst: {error}</p></main>;
  if (!loaded) return <main className="app"><p className="muted">Načítám…</p></main>;

  const cviceni = tiles.find((t) => t.id === TILE_IDS.cviceni);

  return (
    <main className="app">
      <header className="app-head">
        <h1>Dnes</h1>
        <span className="muted">{now.toLocaleDateString('cs-CZ', { weekday: 'long', day: 'numeric', month: 'numeric' })}</span>
      </header>

      <div className="tabs" role="tablist" aria-label="Sekce">
        {(
          [
            ['cviceni', 'Cvičení'],
            ['prace', 'Práce']
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab${tab === id ? ' tab-on' : ''}`} onClick={() => chooseTab(id)}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'cviceni' && cviceni && (
        <ExerciseTile
          tile={cviceni}
          entries={entries[cviceni.id] ?? []}
          today={today}
          onMarkDone={() => void add(cviceni.id, null, 'Cvičení splněno')}
          onDeleteSet={(id) => void remove(id, 'Série')}
          onAddReps={(v) => void add(cviceni.id, v, `${cviceni.metric?.name ?? 'Série'} ${v} ${cviceni.metric?.unit ?? ''}`.trim())}
        />
      )}

      {tab === 'prace' && (
        <WorkView
          tiles={tiles}
          entries={entries}
          today={today}
          now={now}
          onAdd={(id, v, label) => void add(id, v, label)}
          onDelete={(id, label) => void remove(id, label)}
          onToggleTimer={(t) => void toggleTimer(t)}
        />
      )}

      <div className="data-row">
        <button className="btn-export" onClick={() => void exportData()}>
          Exportovat data (JSON)
        </button>
        <button className="btn-export" onClick={() => fileInput.current?.click()}>
          Importovat data (JSON)
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void importFile(f);
          }}
        />
      </div>
      {importMsg && (
        <p role="status" className={importMsg.ok ? 'import-ok' : 'error'}>
          {importMsg.text}
        </p>
      )}

      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          <button onClick={() => void undo()}>Zpět</button>
        </div>
      )}
    </main>
  );
}
