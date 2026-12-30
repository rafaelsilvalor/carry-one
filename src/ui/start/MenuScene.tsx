import type { CSSProperties } from 'react';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import type { PlayableScenario } from './climbs';
import type { Standing } from './RunPicker';

interface Props {
  chosen: PlayableScenario;
  /** Undefined until it is read. */
  standing: Standing | undefined;
}

/** What the person has done in the chosen run, drawn on the water. The row of the choice says the same in words. */
export function MenuScene({ chosen, standing }: Props) {
  const isClimb = chosen.run === 'climb';
  const steps = isClimb ? chosen.rungs.length : chosen.track.length;
  // Before the first run, the person is on the first step. Without the reading, nobody knows.
  const reached = standing === undefined ? 0 : ((isClimb ? standing.rung : standing.value) ?? 1);
  return (
    // Another choice is another scene, which comes in piece by piece.
    <div key={chosen.id} className="menu-scene" data-run={chosen.run} aria-hidden="true">
      <div className="menu-steps" style={{ '--steps': steps } as CSSProperties}>
        {Array.from({ length: steps }, (_, i) => (
          <i key={i} data-step={i + 1 === reached ? 'here' : i < reached ? 'done' : undefined} style={{ '--i': i } as CSSProperties} />
        ))}
      </div>
      {standing === undefined ? null : <Plate {...standing} steps={steps} />}
    </div>
  );
}

function Plate({ kind, value, rung, steps }: Standing & { steps: number }) {
  const { text, number } = useI18n();
  if (value === null) return <p className="menu-plate">{text(kind === 'level' ? 'start.noLevel' : 'start.noRecord')}</p>;
  const written = number(value);
  return (
    <p className="menu-plate">
      {text(kind === 'level' ? 'start.level' : 'start.record')}
      <strong style={{ '--length': Math.max(written.length, 3) } as CSSProperties}>
        <Digits>{written}</Digits>
      </strong>
      {kind === 'level' ? text('result.rungOf', { rung: value, rungs: steps }) : null}
      {rung === undefined ? null : `${text('result.rung')} ${text('result.rungOf', { rung, rungs: steps })}`}
    </p>
  );
}
