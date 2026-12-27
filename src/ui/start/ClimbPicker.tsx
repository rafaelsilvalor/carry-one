import { useId } from 'react';
import type { ClimbScenario } from '../../core/scenario/loadScenario';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';

/** By the id of the climb. `null` is a climb without a record. */
export type Records = ReadonlyMap<string, number | null>;

interface Props {
  climbs: readonly ClimbScenario[];
  chosen: ClimbScenario;
  /** `null` while they are not known. */
  records: Records | null;
  onChoose(climb: ClimbScenario): void;
  /** Enter on a choice, as in any form. */
  onEnter(): void;
}

/** Real radio buttons, so the arrows, the touch and the screen readers work as the browser has them. */
export function ClimbPicker({ climbs, chosen, records, onChoose, onEnter }: Props) {
  const { text, pick } = useI18n();
  const id = useId();
  return (
    <fieldset
      className="climbs"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.repeat) onEnter();
      }}
    >
      <legend className="sr-only">{text('start.climbs')}</legend>
      {climbs.map((climb) => {
        const part = (name: string) => `${id}-${climb.id}-${name}`;
        return (
          <label key={climb.id} className="climb">
            <input
              type="radio"
              name={id}
              value={climb.id}
              checked={climb === chosen}
              onChange={() => onChoose(climb)}
              // The label is the whole row, too long to be the name.
              aria-labelledby={part('name')}
              aria-describedby={`${part('description')} ${part('record')}`}
            />
            <span className="climb-name" id={part('name')}>
              {pick(climb.name)}
            </span>
            <span className="prose climb-description" id={part('description')}>
              {pick(climb.description)}
            </span>
            <span className="start-record" id={part('record')}>
              {records === null ? null : <RecordOf total={records.get(climb.id) ?? null} />}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function RecordOf({ total }: { total: number | null }) {
  const { text, number } = useI18n();
  if (total === null) return text('start.noRecord');
  return (
    <>
      {/* In one piece, or the browser joins the word and the number in the description of the choice. */}
      <span className="sr-only">{`${text('start.record')} ${number(total)}`}</span>
      <span aria-hidden="true">
        {text('start.record')}{' '}
        <strong>
          <Digits>{number(total)}</Digits>
        </strong>
      </span>
    </>
  );
}
