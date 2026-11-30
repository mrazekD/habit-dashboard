import { useState } from 'react';
import { doneDays, lastDays, repsByDay, repsProgress, streak } from '../domain/stats';
import type { Entry, Tile } from '../domain/types';
import { RepsChart } from './RepsChart';

interface Props {
  tile: Tile;
  entries: Entry[];
  today: string;
  onMarkDone: () => void;
  onAddReps: (value: number) => void;
}

const DAY_WORD = (n: number) => (n === 1 ? 'den' : n >= 2 && n <= 4 ? 'dny' : 'dní');

export function ExerciseTile({ tile, entries, today, onMarkDone, onAddReps }: Props) {
  const metric = tile.metric;
  const done = doneDays(entries);
  const doneToday = done.has(today);
  const reps = repsByDay(entries);
  const progress = repsProgress(reps, today);
  const s = streak(done, today);

  const lastSet = [...entries].filter((e) => e.value !== null).sort((a, b) => b.ts.localeCompare(a.ts))[0]?.value;
  const [pending, setPending] = useState<number | null>(null);
  const step = metric?.step ?? 5;
  const value = pending ?? lastSet ?? 10;

  return (
    <section className="tile" aria-label={tile.title}>
      <div className="tile-head">
        <h2>{tile.title}</h2>
        <span className="tag">{tile.direction === 'good' ? 'zvyk' : 'zlozvyk'}</span>
      </div>

      <div className="big-row">
        <span className="big">{s}</span>
        <span className="unit">
          {DAY_WORD(s)} v řadě
        </span>
      </div>

      <div className="dots" aria-label="Posledních 7 dní">
        {lastDays(today, 7).map((d) => (
          <span key={d} className={`dot${done.has(d) ? ' dot-on' : ''}`} title={d} />
        ))}
      </div>

      <button className={`btn-main${doneToday ? ' btn-done' : ''}`} onClick={onMarkDone} disabled={doneToday}>
        {doneToday ? 'Dnes splněno ✓' : 'Označit dnes'}
      </button>

      {metric && (
        <div className="reps">
          <div className="reps-head">
            <h3>{metric.name}</h3>
            <span className="muted">
              dnes <strong>{progress.todayTotal}</strong> {metric.unit}
            </span>
          </div>

          <div className="stepper" role="group" aria-label={`Počet opakování: ${metric.name}`}>
            <button aria-label={`Méně o ${step}`} onClick={() => setPending(Math.max(1, value - step))}>
              −
            </button>
            <span className="stepper-val">{value}</span>
            <button aria-label={`Více o ${step}`} onClick={() => setPending(value + step)}>
              +
            </button>
          </div>
          <button className="btn-reps" onClick={() => onAddReps(value)}>
            Zapsat sérii {value} {metric.unit}
          </button>

          <RepsChart reps={reps} today={today} unit={metric.unit} />

          <dl className="facts">
            <div>
              <dt>Posledních 7 dní</dt>
              <dd>
                {progress.last7} {metric.unit}
                {progress.deltaPct !== null && (
                  <span className={`delta ${progress.deltaPct >= 0 ? 'delta-up' : 'delta-down'}`}>
                    {progress.deltaPct >= 0 ? '▲' : '▼'} {Math.abs(progress.deltaPct)} %
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt>Nejlepší den</dt>
              <dd>{progress.bestDay ? `${progress.bestDay.total} ${metric.unit}` : '–'}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
