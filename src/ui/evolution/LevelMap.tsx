import { useId, type CSSProperties, type KeyboardEvent } from 'react';
import type { SkillTag } from '../../core/engine/question';
import type { Evolution } from '../../core/telemetry/evolution';
import { useI18n } from '../i18n/useI18n';
import { skillName } from '../result/resultView';
import { besideOf, columnsOf, stateOf, statusOf } from './evolutionView';

interface Props {
  evolution: Evolution;
  chosen: SkillTag;
  onChoose(skill: SkillTag): void;
}

/** The tide: a block for each level, in the column of its area, that fills as the person masters them. */
export function LevelMap({ evolution, chosen, onChoose }: Props) {
  const { text } = useI18n();
  const id = useId();
  const columns = columnsOf(evolution.levels);
  // All the names in one size, the one that the longest needs.
  const longest = Math.max(...columns.map(({ id: area }) => text(`area.${area}`).length));

  /** The browser would go around in the order of the page, and not of what the person sees. */
  const onKey = (event: KeyboardEvent<HTMLElement>) => {
    if (!event.key.startsWith('Arrow') || event.ctrlKey || event.metaKey || event.altKey) return;
    const next = besideOf(columns, chosen, event.key);
    // Past its edges, the key leaves the map.
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.querySelector<HTMLInputElement>(`[value="${next}"]`)?.focus();
    onChoose(next);
  };

  return (
    <div className="evolution-map" data-own-arrows role="radiogroup" aria-label={text('evolution.levels')} onKeyDown={onKey}>
      {columns.map(({ id: area, sign, levels }) => (
        <div key={area} className="evolution-column">
          <p aria-hidden="true">
            <span className="evolution-area" style={{ '--length': longest } as CSSProperties}>
              {text(`area.${area}`)}
            </span>
            <span className="evolution-sign">{sign}</span>
          </p>
          {levels.map((level) => (
            <label key={level.skill} className="evolution-level" data-state={stateOf(level)} data-mastered={level.isMastered ? '' : undefined} data-review={level.reviewIn === 0 ? '' : undefined}>
              <input
                type="radio"
                name={id}
                value={level.skill}
                checked={level.skill === chosen}
                onChange={() => onChoose(level.skill)}
                aria-label={`${level.number}. ${text(skillName(level.skill))}`}
                aria-describedby={`${id}-${level.skill}`}
              />
              <span aria-hidden="true">{level.number}</span>
              <span className="sr-only" id={`${id}-${level.skill}`}>
                {statusOf(level, evolution).map(({ key, values }) => text(key, values)).join(' ')}
              </span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}

/** What each block means. A screen reader hears it with each level. */
export function MapKey() {
  const { text } = useI18n();
  return (
    <ul className="evolution-key" aria-hidden="true">
      {(['mastered', 'here', 'tested', 'open', 'review'] as const).map((state) => (
        <li key={state}>
          <i className="evolution-level" data-state={state} data-review={state === 'review' ? '' : undefined} />
          {text(`evolution.key.${state}`)}
        </li>
      ))}
    </ul>
  );
}
