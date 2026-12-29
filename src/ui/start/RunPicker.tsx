import { useId } from 'react';
import type { PlayableScenario } from './climbs';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';

/** What the person has got to so far: the best total of a Climb, or the level of the Training. */
export interface Standing {
  kind: 'record' | 'level';
  /** `null` before the first run. */
  value: number | null;
}

/** By the id of the scenario. One that could not be read is not there. */
export type Standings = ReadonlyMap<string, Standing>;

interface Props {
  choices: readonly PlayableScenario[];
  chosen: PlayableScenario;
  standings: Standings;
  onChoose(choice: PlayableScenario): void;
  /** Enter on a choice, as in any form. */
  onEnter(): void;
}

/** Real radio buttons, so the arrows, the touch and the screen readers work as the browser has them. */
export function RunPicker({ choices, chosen, standings, onChoose, onEnter }: Props) {
  const { text, pick } = useI18n();
  const id = useId();
  return (
    <fieldset
      className="choices"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.repeat) onEnter();
      }}
    >
      <legend>{text('start.choices')}</legend>
      {choices.map((choice) => {
        const part = (name: string) => `${id}-${choice.id}-${name}`;
        const standing = standings.get(choice.id);
        return (
          <label key={choice.id} className="choice">
            <input
              type="radio"
              name={id}
              value={choice.id}
              checked={choice === chosen}
              onChange={() => onChoose(choice)}
              // The label is the whole row, too long to be the name.
              aria-labelledby={part('name')}
              aria-describedby={`${part('description')} ${part('standing')}`}
            />
            <span className="choice-name" id={part('name')}>
              {pick(choice.name)}
            </span>
            <span className="prose choice-description" id={part('description')}>
              {pick(choice.description)}
            </span>
            <span className="choice-standing" id={part('standing')}>
              {standing === undefined ? null : <StandingOf {...standing} />}
            </span>
          </label>
        );
      })}
    </fieldset>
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
