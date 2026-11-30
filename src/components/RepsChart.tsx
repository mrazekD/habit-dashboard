import { lastDays } from '../domain/stats';

interface Props {
  reps: Map<string, number>;
  today: string;
  unit: string;
}

const WEEKDAYS = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

function weekday(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

/** Sloupce posledních 14 dní. Hodnota je vždy vypsaná, nejlepší den je zvýrazněný tmavší barvou. */
export function RepsChart({ reps, today, unit }: Props) {
  const days = lastDays(today, 14);
  const values = days.map((d) => reps.get(d) ?? 0);
  const max = Math.max(...values, 1);
  const best = Math.max(...values);
  return (
    <div className="chart" role="img" aria-label={`Opakování za posledních 14 dní, nejvíce ${best} ${unit}`}>
      {days.map((d, i) => {
        const v = values[i];
        const isBest = v > 0 && v === best;
        return (
          <div className="chart-col" key={d}>
            <span className={`chart-val${isBest ? ' chart-val-best' : ''}`}>{v > 0 ? v : ''}</span>
            <span
              className={`chart-bar${isBest ? ' chart-bar-best' : ''}${d === today ? ' chart-bar-today' : ''}`}
              style={{ height: `${Math.max(v > 0 ? 4 : 2, Math.round((v / max) * 72))}px` }}
            />
            <span className="chart-day">{weekday(d)}</span>
          </div>
        );
      })}
    </div>
  );
}
