import { weeklyReps } from '../domain/stats';

interface Props {
  reps: Map<string, number>;
  today: string;
  unit: string;
}

const WEEKS = 8;

function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${d}.${m}.`;
}

/** Součty opakování za posledních 8 týdnů. Popisek sloupce je pondělí týdne, hodnota je vždy vypsaná. */
export function RepsChart({ reps, today, unit }: Props) {
  const weeks = weeklyReps(reps, today, WEEKS);
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const best = Math.max(...weeks.map((w) => w.total));
  return (
    <div>
      <div className="chart-title">Opakování po týdnech (od pondělí)</div>
      <div className="chart" role="img" aria-label={`Opakování za posledních ${WEEKS} týdnů, nejvíce ${best} ${unit} za týden`}>
        {weeks.map((w, i) => {
          const isBest = w.total > 0 && w.total === best;
          const current = i === weeks.length - 1;
          return (
            <div className="chart-col" key={w.start}>
              <span className={`chart-val${isBest ? ' chart-val-best' : ''}`}>{w.total > 0 ? w.total : ''}</span>
              <span
                className={`chart-bar${isBest ? ' chart-bar-best' : ''}${current ? ' chart-bar-today' : ''}`}
                style={{ height: `${Math.max(w.total > 0 ? 4 : 2, Math.round((w.total / max) * 72))}px` }}
              />
              <span className="chart-day">{shortDate(w.start)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
