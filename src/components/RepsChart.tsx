import { lastDays, weekStart, type RepSet } from '../domain/stats';

interface Props {
  sets: Map<string, RepSet[]>;
  today: string;
  unit: string;
}

const DAYS = 14;
const BAR_MAX = 104;
const WEEKDAYS = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];
// Světlá a tmavá barva série. Tmavší série = více opakování (rozlišení je ve světlosti, ne v odstínu).
const LIGHT = [182, 220, 211];
const DARK = [11, 79, 68];

function weekday(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

function shade(value: number, min: number, max: number): string {
  const t = max === min ? 0.6 : (value - min) / (max - min);
  const c = LIGHT.map((l, i) => Math.round(l + (DARK[i] - l) * t));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * Opakování za posledních 14 dní. Sloupec dne je rozdělený na jednotlivé série
 * (první zapsaná dole, mezi sériemi je mezera, bez čísel). Čím tmavší série, tím víc
 * opakování měla. Mezera před pondělím odděluje týdny.
 */
export function RepsChart({ sets, today, unit }: Props) {
  const days = lastDays(today, DAYS);
  const perDay = days.map((d) => (sets.get(d) ?? []).map((s) => s.value));
  const totals = perDay.map((v) => v.reduce((a, b) => a + b, 0));
  const allValues = perDay.flat();
  const min = allValues.length ? Math.min(...allValues) : 0;
  const max = allValues.length ? Math.max(...allValues) : 0;
  const maxTotal = Math.max(...totals, 1);
  const bestTotal = Math.max(...totals);

  return (
    <div>
      <div className="chart-title">Opakování za posledních 14 dní, každá série zvlášť</div>
      <div className="chart" role="img" aria-label={`Opakování za posledních ${DAYS} dní, nejvíce ${bestTotal} ${unit} za den`}>
        {days.map((d, i) => {
          const total = totals[i];
          const height = total > 0 ? Math.max(8, Math.round((total / maxTotal) * BAR_MAX)) : 2;
          const weekGap = d === weekStart(d) && i > 0;
          return (
            <div className={`chart-col${weekGap ? ' chart-col-week' : ''}`} key={d}>
              <span className={`chart-val${total > 0 && total === bestTotal ? ' chart-val-best' : ''}`}>{total > 0 ? total : ''}</span>
              <span className={`chart-bar${d === today ? ' chart-bar-today' : ''}${total === 0 ? ' chart-bar-empty' : ''}`} style={{ height: `${height}px` }}>
                {perDay[i].map((v, k) => (
                  <span key={k} className="seg" style={{ flexGrow: v, background: shade(v, min, max) }} title={`${v} ${unit}`} />
                ))}
              </span>
              <span className={`chart-day${d === today ? ' chart-day-today' : ''}`}>{weekday(d)}</span>
            </div>
          );
        })}
      </div>
      {allValues.length > 0 && (
        <div className="legend" aria-hidden="true">
          <span>{min} {unit}</span>
          <span className="legend-bar" style={{ background: `linear-gradient(90deg, ${shade(min, min, max)}, ${shade(max, min, max)})` }} />
          <span>{max} {unit}</span>
          <span className="legend-note">v jedné sérii</span>
        </div>
      )}
    </div>
  );
}
