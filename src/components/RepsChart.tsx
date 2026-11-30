import { weeklySets, type RepSet } from '../domain/stats';

interface Props {
  sets: Map<string, RepSet[]>;
  today: string;
  unit: string;
}

const WEEKS = 8;
/** Nejmenší šířka jedné série v pixelech, aby se do ní vešlo číslo. */
const MIN_SEG = 18;

function shortDate(key: string): string {
  const [, m, d] = key.split('-').map(Number);
  return `${d}.${m}.`;
}

/**
 * Součty opakování po týdnech jako vodorovné pruhy. Každá série je samostatný úsek
 * s číslem uvnitř (nejstarší vlevo), mezi úseky je mezera. Pruhy jsou vodorovné proto,
 * aby se do každé série vešlo číslo i při malém počtu opakování.
 */
export function RepsChart({ sets, today, unit }: Props) {
  const all = weeklySets(sets, today, WEEKS);
  const firstData = all.findIndex((w) => w.total > 0);
  const from = firstData === -1 ? all.length - 1 : Math.min(firstData, all.length - 1);
  const weeks = all.slice(from);
  const max = Math.max(...weeks.map((w) => w.total), 1);
  const best = Math.max(...weeks.map((w) => w.total));

  return (
    <div>
      <div className="chart-title">Opakování po týdnech, každá série zvlášť</div>
      <ol className="hbars" aria-label={`Opakování po týdnech, nejvíce ${best} ${unit} za týden`}>
        {weeks.map((w, i) => {
          const isBest = w.total > 0 && w.total === best;
          const current = i === weeks.length - 1;
          const width = `max(${((w.total / max) * 100).toFixed(1)}%, ${w.sets.length * MIN_SEG}px)`;
          return (
            <li key={w.start} className={`hrow${current ? ' hrow-current' : ''}`}>
              <div className="hrow-head">
                <span className="hrow-date">{current ? `${shortDate(w.start)} (tento týden)` : shortDate(w.start)}</span>
                <span className={`hrow-total${isBest ? ' hrow-total-best' : ''}`}>{w.total > 0 ? `${w.total} ${unit}` : ''}</span>
              </div>
              <div className="hrow-area">
                {w.total === 0 ? (
                  <span className="hrow-empty">{current ? 'zatím nic' : '–'}</span>
                ) : (
                  <span className={`hbar${isBest ? ' hbar-best' : ''}`} style={{ width }}>
                    {w.sets.map((v, k) => (
                      <span key={k} className="hseg" style={{ flexGrow: v }}>
                        {v}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
