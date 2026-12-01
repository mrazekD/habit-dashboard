import { dayKey } from '../domain/stats';
import { TILE_IDS } from '../domain/tiles';
import type { Entry, Tile } from '../domain/types';
import {
  countByDay, dayBreakdown, elapsedMinutes, FOCUS_WEEK_GOAL_MIN, formatHm, MEETING_LIMIT_MIN, minutesByDay, WORK_DAY_MIN, workWeek
} from '../domain/work';

interface Props {
  tiles: Tile[];
  entries: Record<string, Entry[]>;
  today: string;
  now: Date;
  onAdd: (tileId: string, value: number, label: string) => void;
  onDelete: (id: string, label: string) => void;
  onToggleTimer: (tile: Tile) => void;
}

const WEEKDAY = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

function timeOf(d: Date): string {
  return d.toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

/** Zápis, který končí v čase ts a trval `min` minut: "9:30–10:15". */
function range(ts: string, min: number): string {
  const end = new Date(ts);
  return `${timeOf(new Date(end.getTime() - min * 60000))}–${timeOf(end)}`;
}

const meetWord = (n: number) => (n === 1 ? 'schůzka' : n >= 2 && n <= 4 ? 'schůzky' : 'schůzek');

export function WorkView({ tiles, entries, today, now, onAdd, onDelete, onToggleTimer }: Props) {
  const meetTile = tiles.find((t) => t.id === TILE_IDS.schuzky);
  const focusTile = tiles.find((t) => t.id === TILE_IDS.soustredeni);
  const drobTile = tiles.find((t) => t.id === TILE_IDS.drobnosti);
  if (!meetTile || !focusTile || !drobTile) return null;

  const meetEntries = entries[meetTile.id] ?? [];
  const focusEntries = entries[focusTile.id] ?? [];
  const drobEntries = entries[drobTile.id] ?? [];
  const meetBy = minutesByDay(meetEntries);
  const focusBy = minutesByDay(focusEntries);
  const drobBy = countByDay(drobEntries);

  // Běžící časovač se počítá do dne jen tehdy, když byl spuštěn dnes.
  const since = focusTile.runningSince;
  const runningToday = since !== null && dayKey(new Date(since)) === today;
  const runningMin = runningToday ? elapsedMinutes(since, now) : 0;
  const staleTimer = since !== null && !runningToday;

  const meet = meetBy.get(today) ?? 0;
  const focusSaved = focusBy.get(today) ?? 0;
  const focus = focusSaved + runningMin;
  const drob = drobBy.get(today) ?? 0;
  const bd = dayBreakdown(meet, focus);

  const todayMeet = meetEntries.filter((e) => e.localDay === today).sort((a, b) => a.ts.localeCompare(b.ts));
  const todayFocus = focusEntries.filter((e) => e.localDay === today).sort((a, b) => a.ts.localeCompare(b.ts));
  const lastDrob = drobEntries.filter((e) => e.localDay === today).sort((a, b) => b.ts.localeCompare(a.ts))[0];
  const drobAgo = lastDrob ? Math.max(0, Math.round((now.getTime() - new Date(lastDrob.ts).getTime()) / 60000)) : null;

  const week = workWeek(meetBy, minutesByDay(focusEntries), drobBy, today);
  const weekFocus = week.reduce((a, d) => a + d.focus, 0) + runningMin;
  const shown = week.filter((d, i) => i < 5 || d.meet > 0 || d.focus > 0);
  const maxDay = Math.max(WORK_DAY_MIN, ...shown.map((d) => d.meet + d.focus));
  const over = meet - MEETING_LIMIT_MIN;

  return (
    <div className="work">
      <section className="card" aria-label="Kam se den rozpadl">
        <div className="card-head">
          <h2>Kam se den rozpadl</h2>
          <span className="muted">pracovní den {WORK_DAY_MIN / 60} h</span>
        </div>
        <div className="daybar" role="img" aria-label={`Schůzky ${formatHm(meet)}, soustředění ${formatHm(focus)}, ostatní ${formatHm(bd.other)}`}>
          <span className="daybar-meet" style={{ flexGrow: Math.max(meet, 0.001) }} />
          <span className="daybar-focus" style={{ flexGrow: Math.max(focus, 0.001) }} />
          <span className="daybar-other" style={{ flexGrow: Math.max(bd.other, 0.001) }} />
        </div>
        <div className="legend3">
          <div>
            <div className="lg"><span className="sw sw-meet" />Schůzky</div>
            <div className="lg-val">{formatHm(meet)}</div>
            <div className="lg-pct">{bd.meetPct} % dne</div>
          </div>
          <div>
            <div className="lg"><span className="sw sw-focus" />Soustředění</div>
            <div className="lg-val">{formatHm(focus)}</div>
            <div className="lg-pct">{bd.focusPct} % dne</div>
          </div>
          <div>
            <div className="lg"><span className="sw sw-other" />Ostatní</div>
            <div className="lg-val">{formatHm(bd.other)}</div>
            <div className="lg-pct">{bd.otherPct} % dne</div>
          </div>
        </div>
        <p className="insight">
          Ostatní je zbytek dne: přechody, drobnosti a čas, který jsi nezapsal.
        </p>
      </section>

      <section className="tile tile-bad" aria-label="Schůzky">
        <div className="tile-head">
          <h2>Schůzky</h2>
          <span className="tag">limit {MEETING_LIMIT_MIN / 60} h denně</span>
        </div>
        <div className="big-row">
          <span className="big">{formatHm(meet)}</span>
          <span className="unit">h:min · {todayMeet.length} {meetWord(todayMeet.length)}</span>
        </div>
        <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.min(100, Math.round((meet / MEETING_LIMIT_MIN) * 100))}%` }} /></div>
        <div className="week-msg">{over > 0 ? `Přes limit o ${over} min` : `Do limitu zbývá ${-over} min`}</div>
        <div className="chips-row">
          <span className="chips-label">Skončila:</span>
          {[15, 30, 60].map((m) => (
            <button key={m} className="btn-chip" aria-label={`Schůzka trvala ${m} minut`} onClick={() => onAdd(meetTile.id, m, `Schůzka ${m} min`)}>
              {m} min
            </button>
          ))}
        </div>
        {todayMeet.length > 0 && (
          <ol className="set-list">
            {todayMeet.map((e) => (
              <li key={e.id}>
                <span className="set-no">{range(e.ts, e.value ?? 0)}</span>
                <span className="set-val">{e.value} min</span>
                <button aria-label={`Smazat schůzku ${range(e.ts, e.value ?? 0)}`} onClick={() => onDelete(e.id, 'Schůzka')}>×</button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="pair">
        <section className="tile tile-bad" aria-label="Drobnosti">
          <div className="tile-head">
            <h2>Drobnosti</h2>
            <span className="tag">volitelné</span>
          </div>
          <div className="big-row">
            <span className="big">{drob}</span>
            <span className="unit">dnes</span>
          </div>
          <div className="week-msg">{drobAgo === null ? 'Zatím nic' : `Naposledy před ${drobAgo} min`}</div>
          <div className="stepper-mini">
            <button aria-label="Drobnost minus jedna" disabled={!lastDrob} onClick={() => lastDrob && onDelete(lastDrob.id, 'Drobnost')}>−</button>
            <button className="plus" aria-label="Vyrušila mě drobnost" onClick={() => onAdd(drobTile.id, 1, 'Drobnost')}>+1</button>
          </div>
        </section>

        <section className="tile" aria-label="Soustředění">
          <div className="tile-head">
            <h2>Soustředění</h2>
            <span className="tag">zvyk</span>
          </div>
          <div className="big-row">
            <span className="big">{formatHm(focus)}</span>
          </div>
          <div className="week-msg">
            {staleTimer ? 'Časovač běží ještě od dřívějška' : runningToday ? `Běží ${formatHm(runningMin)}` : 'Zastaveno'}
          </div>
          <button className={`btn-main${since ? ' btn-done' : ''}`} onClick={() => onToggleTimer(focusTile)}>
            {since ? 'Stop' : 'Start'}
          </button>
        </section>
      </div>

      {todayFocus.length > 0 && (
        <section className="card" aria-label="Dnešní soustředění">
          <h3>Soustředění dnes</h3>
          <ol className="set-list">
            {todayFocus.map((e) => (
              <li key={e.id}>
                <span className="set-no">{range(e.ts, e.value ?? 0)}</span>
                <span className="set-val">{e.value} min</span>
                <button aria-label={`Smazat blok ${range(e.ts, e.value ?? 0)}`} onClick={() => onDelete(e.id, 'Blok soustředění')}>×</button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="card" aria-label="Tento týden">
        <div className="card-head">
          <h2>Tento týden</h2>
          <span className="muted">soustředění {formatHm(weekFocus)} z {formatHm(FOCUS_WEEK_GOAL_MIN)}</span>
        </div>
        <div className="wk-bars">
          {shown.map((d) => (
            <div className="wk-col" key={d.day}>
              <div className="wk-bar" style={{ height: `${Math.max(2, Math.round(((d.meet + d.focus) / maxDay) * 96))}px` }}>
                <span className="wk-seg-focus" style={{ flexGrow: d.focus }} />
                <span className="wk-seg-meet" style={{ flexGrow: d.meet }} />
              </div>
            </div>
          ))}
        </div>
        <div className="wk-labels">
          {shown.map((d) => (
            <div className="wk-col" key={d.day}>
              <div className={`wk-day${d.day === today ? ' wk-day-today' : ''}`}>{WEEKDAY[week.indexOf(d)]}</div>
              <div>S {d.meet || d.focus ? formatHm(d.meet) : '–'}</div>
              <div>F {d.meet || d.focus ? formatHm(d.focus) : '–'}</div>
            </div>
          ))}
        </div>
        <p className="muted small">S = schůzky, F = soustředěná práce (h:min). Výška pruhu je podíl pracovního dne.</p>
      </section>
    </div>
  );
}
