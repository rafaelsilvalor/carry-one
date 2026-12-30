import { Fragment, useEffect, useId, useRef, type CSSProperties } from 'react';
import type { Scenario, SprintScenario } from '../../core/scenario/loadScenario';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import type { Row } from './runs';

/** What the person has got to so far: the best total of a Climb or of a Sprint, or the level of the Training. */
export interface Standing {
  kind: 'record' | 'level';
  /** `null` before the first run. */
  value: number | null;
  /** Of a record of the Climb: where that run ended. */
  rung?: number | undefined;
}

/** By the id of the scenario. One that could not be read is not there. */
export type Standings = ReadonlyMap<string, Standing>;

export interface OtherRow {
  id: 'evolution' | 'settings';
  isChosen: boolean;
  onChoose(): void;
}

const otherTexts = {
  evolution: { name: 'evolution.title', about: 'evolution.about' },
  settings: { name: 'start.settings', about: 'start.settingsAbout' },
} as const;

interface Props {
  rows: readonly Row[];
  chosen: Scenario;
  standings: Standings;
  onChoose(choice: Scenario): void;
  /** The last rows, which open something else than a run, where it has no button of its own. */
  others?: readonly OtherRow[];
  /** Enter on a choice, as in any form. */
  onEnter(): void;
}

/** Real radio buttons, so the arrows, the touch and the screen readers work as the browser has them. */
export function RunPicker({ rows, chosen, standings, others = [], onChoose, onEnter }: Props) {
  const { text, pick } = useI18n();
  const id = useId();
  const other = others.findIndex(({ isChosen }) => isChosen);
  const at = other === -1 ? rows.findIndex(({ choice }) => choice === chosen) : rows.length + other;
  return (
    <fieldset
      className="choices"
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return;
        // The focus may go to an option, which must not open with the same key.
        event.preventDefault();
        if (!event.repeat) onEnter();
      }}
    >
      <legend>{text('start.choices')}</legend>
      {rows.map(({ choice, sprints }) => {
        // Of the line: another difficulty of the Sprint is still the same one.
        const line = sprints === undefined ? choice.id : 'sprint';
        const part = (name: string) => `${id}-${line}-${name}`;
        const isChosen = other === -1 && choice === chosen;
        const name = sprints === undefined ? pick(choice.name) : text('sprint.title');
        const standing = standings.get(choice.id);
        return (
          <Fragment key={line}>
          <label className="choice">
            <input
              type="radio"
              name={id}
              value={choice.id}
              checked={isChosen}
              onChange={() => onChoose(choice)}
              // The label is the whole row, too long to be the name.
              aria-labelledby={part('name')}
              aria-describedby={`${part('description')} ${part('standing')}`}
            />
            <span className="choice-name" id={part('name')} style={lengthOf(name)}>
              {name}
            </span>
            <span className="prose choice-description" id={part('description')}>
              {pick(choice.description)}
            </span>
            <span className="choice-standing" id={part('standing')}>
              {standing === undefined ? null : <StandingOf {...standing} />}
            </span>
          </label>
          {sprints !== undefined && isChosen ? <Difficulties {...{ sprints, chosen, standings, onChoose }} /> : null}
          </Fragment>
        );
      })}
      {others.map((row) => (
        <label key={row.id} className="choice">
          <input
            type="radio"
            name={id}
            value={row.id}
            checked={row.isChosen}
            onChange={row.onChoose}
            aria-labelledby={`${id}-${row.id}`}
            aria-describedby={`${id}-${row.id}-description`}
          />
          <span className="choice-name" id={`${id}-${row.id}`} style={lengthOf(text(otherTexts[row.id].name))}>
            {text(otherTexts[row.id].name)}
          </span>
          <span className="prose choice-description" id={`${id}-${row.id}-description`}>
            {text(otherTexts[row.id].about)}
          </span>
        </label>
      ))}
      <span className="menu-bar" aria-hidden="true" style={{ '--at': at } as CSSProperties} />
    </fieldset>
  );
}

/** For a name that has to fit in one line. */
const lengthOf = (name: string) => ({ '--length': name.length }) as CSSProperties;

/** The difficulties of the Sprint, each with its record. They only show with the Sprint chosen, so the list stays short. */
function Difficulties({ sprints, chosen, standings, onChoose }: Pick<Props, 'chosen' | 'standings' | 'onChoose'> & { sprints: readonly SprintScenario[] }) {
  const { text, pick } = useI18n();
  const id = useId();
  const list = useRef<HTMLDivElement>(null);
  // They may come under the action. Not when the game opens on them: the page starts at the top.
  useEffect(() => {
    if (list.current?.parentElement?.contains(document.activeElement)) list.current.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div ref={list} className="levels" role="radiogroup" aria-label={text('sprint.difficulty')}>
      {sprints.map((sprint) => {
        const standing = standings.get(sprint.id);
        return (
          <label key={sprint.id} className="level">
            <input
              type="radio"
              name={id}
              value={sprint.id}
              checked={sprint === chosen}
              onChange={() => onChoose(sprint)}
              aria-labelledby={`${id}-${sprint.id}`}
              aria-describedby={`${id}-${sprint.id}-standing`}
            />
            <span className="level-name" id={`${id}-${sprint.id}`}>
              {pick(sprint.name)}
            </span>
            <span className="level-standing" id={`${id}-${sprint.id}-standing`}>
              {standing === undefined ? null : <StandingOf {...standing} />}
            </span>
          </label>
        );
      })}
    </div>
  );
}

function StandingOf({ kind, value }: Standing) {
  const { text, number } = useI18n();
  const isLevel = kind === 'level';
  if (value === null) return text(isLevel ? 'start.noLevel' : 'start.noRecord');
  const word = text(isLevel ? 'start.level' : 'start.record');
  return (
    <>
      {/* In one piece, or the browser joins the word and the number in the description of the choice. */}
      <span className="sr-only">{`${word} ${number(value)}`}</span>
      <span aria-hidden="true">
        {word}{' '}
        <strong>
          <Digits>{number(value)}</Digits>
        </strong>
      </span>
    </>
  );
}
