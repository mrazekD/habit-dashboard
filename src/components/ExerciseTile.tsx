import { useState } from 'react';
import { bestDay, doneDays, repsByDay, repsDays, weeklyReps } from '../domain/stats';
import type { Entry, Tile } from '../domain/types';
import { RepsChart } from './RepsChart';
import { WeekProgress } from './WeekProgress';

interface Props {
  tile: Tile;
  entries: Entry[];
  today: string;
  onMarkDone: () => void;
  onAddReps: (value: number) => void;
}

export function ExerciseTile({ tile, entries, today, onMarkDone, onAddReps }: Props) {
  const metric = tile.metric;
  const done = doneDays(entries);
  const doneToday = done.has(today);
  const reps = repsByDay(entries);

  const lastSet = [...entries].filter((e) => e.value !== null).sort((a, b) => b.ts.localeCompare(a.ts))[0]?.value;
  const [pending, setPending] = useState<number | null>(null);
  const step = metric?.step ?? 5;
  const value = pending ?? lastSet ?? 10;

  const weeks = weeklyReps(reps, today, 2);
  const thisWeek = weeks[1].total;
  const lastWeek = weeks[0].total;
  const best = bestDay(reps);
  const todayTotal = reps.get(today) ?? 0;

  return (
    <section className="tile" aria-label={tile.title}>
      <div className="tile-head">
        <h2>{tile.title}</h2>
        <span className="tag">{tile.direction === 'good' ? 'zvyk' : 'zlozvyk'}</span>
      </div>

      <WeekProgress days={done} today={today} goal={tile.weeklyGoal} />

      <button className={`btn-main${doneToday ? ' btn-done' : ''}`} onClick={onMarkDone} disabled={doneToday}>
        {doneToday ? 'Dnes splněno ✓' : 'Označit dnes'}
      </button>

      {metric && (
        <div className="reps">
          <div className="reps-head">
            <h3>{metric.name}</h3>
            <span className="muted">
              dnes <strong>{todayTotal}</strong> {metric.unit}
            </span>
          </div>

          <WeekProgress days={repsDays(reps)} today={today} goal={metric.weeklyGoal} compact />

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
              <dt>Tento týden</dt>
              <dd>
                {thisWeek} {metric.unit}
              </dd>
              <dd className="facts-sub">minulý týden {lastWeek} {metric.unit}</dd>
            </div>
            <div>
              <dt>Nejlepší den</dt>
              <dd>{best ? `${best.total} ${metric.unit}` : '–'}</dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}
