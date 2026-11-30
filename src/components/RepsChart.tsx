import { weeklySets, type RepSet } from '../domain/stats';

interface Props {
  sets: Map<string, RepSet[]>;
  today: string;
  unit: string;
}

const WEEKS = 8;
const BAR_MAX = 104;

function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${d}.${m}.`;
}

/**
 * Součty opakování za posledních 8 týdnů. Sloupec je rozdělený na jednotlivé série
 * (nejstarší dole, mezi sériemi je viditelná mezera). Popisek je pondělí týdne.
 */
export function RepsChart({ sets, today, unit }: Props) {
  const weeks = weeklySets(sets, today, WEEKS);
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const best = Math.max(...weeks.map((w) => w.total));
  return (
    <div>
      <div className="chart-title">Opakování po týdnech, každá série zvlášť</div>
      <div className="chart" role="img" aria-label={`Opakování za posledních ${WEEKS} týdnů, nejvíce ${best} ${unit} za týden`}>
        {weeks.map((w, i) => {
          const isBest = w.total > 0 && w.total === best;
          const current = i === weeks.length - 1;
          const height = w.total > 0 ? Math.max(8, Math.round((w.total / max) * BAR_MAX)) : 2;
          return (
            <div className="chart-col" key={w.start}>
              <span className={`chart-val${isBest ? ' chart-val-best' : ''}`}>{w.total > 0 ? w.total : ''}</span>
              <span
                className={`chart-bar${isBest ? ' chart-bar-best' : ''}${current ? ' chart-bar-today' : ''}${w.total === 0 ? ' chart-bar-empty' : ''}`}
                style={{ height: `${height}px` }}
              >
                {w.sets.map((v, k) => (
                  <span key={k} className="seg" style={{ flexGrow: v }} title={`${v} ${unit}`} />
                ))}
              </span>
              <span className="chart-day">{shortDate(w.start)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
