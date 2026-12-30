import type { CSSProperties } from 'react';
import type { TrainingProgress } from '../../core/engine/trainingProgress';
import type { Scenario, TrainingScenario } from '../../core/scenario/loadScenario';
import { standingsOf } from '../../core/telemetry/evolution';
import { columnsOf, stateOf } from '../evolution/evolutionView';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import { clockText, secondsLeft } from '../run/sprintView';
import type { Standing } from './RunPicker';

interface Props {
  chosen: Scenario;
  /** Undefined until it is read. */
  standing: Standing | undefined;
}

/** What the person has done in the chosen run, drawn on the water. The row of the choice says the same in words. */
export function MenuScene({ chosen, standing }: Props) {
  if (chosen.run === 'sprint') return <Stopwatch durationMs={chosen.durationMs} />;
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

/** The tide of the progress: a block for each level, in the column of its area. The screen has the words. */
export function EvolutionScene({ training, progress, hasStarted }: { training: TrainingScenario; progress: TrainingProgress; hasStarted: boolean }) {
  const { text, number } = useI18n();
  const levels = standingsOf(training, progress, hasStarted);
  const mastered = number(levels.filter(({ isMastered }) => isMastered).length);
  return (
    <div className="menu-scene" data-run="evolution" aria-hidden="true">
      <div className="menu-tide" style={{ '--steps': levels.length } as CSSProperties}>
        {columnsOf(levels).map((column, x) => (
          <div key={column.id}>
            {column.levels.map((level, y) => (
              <i key={level.skill} data-state={stateOf(level)} style={{ '--i': 2 * x + y } as CSSProperties} />
            ))}
          </div>
        ))}
      </div>
      <p className="menu-plate">
        <strong style={{ '--length': 3 } as CSSProperties}>
          <Digits>{mastered}</Digits>
        </strong>
        {text('evolution.masteredOf', { levels: levels.length })}
      </p>
    </div>
  );
}

/** How long the run is. The difficulties, with their records, come under it from the list: they can be chosen. */
function Stopwatch({ durationMs }: { durationMs: number }) {
  return (
    <div className="menu-scene" data-run="sprint" aria-hidden="true">
      <p className="menu-plate">
        <strong style={{ '--length': 3 } as CSSProperties}>
          <Digits>{clockText(secondsLeft(durationMs, 0))}</Digits>
        </strong>
      </p>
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
