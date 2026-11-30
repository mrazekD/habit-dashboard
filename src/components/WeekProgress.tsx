import { weekDays, weekStatus, weekStreak } from '../domain/stats';
import { dayWord, weekWord } from './words';

interface Props {
  /** Dny, které se počítají do týdenního cíle. */
  days: Set<string>;
  today: string;
  goal: number | null;
  compact?: boolean;
}

const LABELS = ['Po', 'Út', 'St', 'Čt', 'Pá', 'So', 'Ne'];

/** Ukazatel týdne po–ne: kolik dní je splněno z cíle, série splněných týdnů a co ještě zbývá. */
export function WeekProgress({ days, today, goal, compact = false }: Props) {
  const week = weekDays(today);
  const count = week.filter((d) => days.has(d)).length;

  if (goal === null) {
    return <span className="muted">Tento týden {count} {dayWord(count)}</span>;
  }

  const status = weekStatus(days, today, goal);
  const streak = weekStreak(days, today, goal);
  const message = status.done
    ? 'Týden splněn ✓'
    : status.impossible
      ? 'Tento týden už nejde splnit'
      : `Zbývá ${status.remaining} ${dayWord(status.remaining)}`;

  return (
    <div className={`week${compact ? ' week-compact' : ''}`}>
      <div className="week-top">
        <div className="big-row">
          <span className={compact ? 'mid' : 'big'}>
            {status.count}/{goal}
          </span>
          <span className="unit">{dayWord(goal)} tento týden</span>
        </div>
        {streak > 0 && (
          <span className="chip" title="Série splněných týdnů">
            {streak} {weekWord(streak)} v řadě
          </span>
        )}
      </div>

      <div className="week-dots" role="img" aria-label={`Tento týden splněno ${status.count} z ${goal} dní`}>
        {week.map((d, i) => (
          <div className="week-col" key={d}>
            <span className={`dot${days.has(d) ? ' dot-on' : ''}${d === today ? ' dot-today' : ''}`} />
            <span className={`week-label${d === today ? ' week-label-today' : ''}`}>{LABELS[i]}</span>
          </div>
        ))}
      </div>

      <div className={`week-msg${status.done ? ' week-msg-done' : ''}${status.impossible ? ' week-msg-bad' : ''}`}>{message}</div>
    </div>
  );
}
