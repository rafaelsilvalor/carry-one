import type { CSSProperties, ReactNode } from 'react';
import type { Scenario, TrainingScenario } from '../../core/scenario/loadScenario';
import { standingsOf } from '../../core/telemetry/evolution';
import { columnsOf, stateOf } from '../evolution/evolutionView';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import { clockText, secondsLeft } from '../run/sprintView';
import { bars, languageBars, recordBars, type Bars } from './bars';
import type { MenuItem } from './menu';
import type { KnownTraining, Standing, Standings } from './standings';
import type { Setting } from './useSettings';

interface Props {
  item: MenuItem;
  /** Undefined until it is read, and for what has none. */
  standing?: Standing | undefined;
  known?: KnownTraining | undefined;
  training?: TrainingScenario | undefined;
  /** What can set a record, and each one. */
  runs?: readonly Scenario[];
  standings?: Standings | undefined;
  language: Setting | undefined;
}

/** What the marked line is, drawn on the water in large bars. The line says the same in words. */
export function MenuScene({ item: { drawing }, standing, known, training, runs = [], standings, language }: Props) {
  if (drawing === undefined) return null;
  if (drawing === 'tide') return known === undefined ? null : <EvolutionScene {...known} />;
  if (drawing === 'training') return training === undefined ? null : <RunScene chosen={training} standing={standing} />;
  if (drawing === 'records') return <RecordsScene {...{ runs, standings }} />;
  if (drawing === 'languages') return <LanguagesScene setting={language} />;
  if (typeof drawing === 'string') return <BarsScene {...bars[drawing]} />;
  return <RunScene chosen={drawing} standing={standing} />;
}

function BarsScene({ way, lanes, children }: Bars & { children?: ReactNode }) {
  return (
    <div className="menu-scene" data-run="bars" data-way={way} aria-hidden="true">
      <div className="menu-steps" style={{ '--steps': lanes.length } as CSSProperties}>
        {lanes.flatMap((pieces, lane) =>
          pieces.map(([from, to, state = 'done'], i) => (
            <i key={`${lane}-${i}`} data-step={state === 'open' ? undefined : state} style={{ '--i': lane, '--from': from, '--to': to } as CSSProperties} />
          )),
        )}
      </div>
      {children}
    </div>
  );
}

/** A bar for each run. Their points are not compared: each run has its own rules. */
function RecordsScene({ runs, standings }: { runs: readonly Scenario[]; standings: Standings | undefined }) {
  const { text, number } = useI18n();
  if (standings === undefined) return null;
  const hasRecord = runs.map(({ id }) => typeof standings.get(id)?.value === 'number');
  return (
    <BarsScene {...recordBars(hasRecord)}>
      <p className="menu-plate">
        <strong style={{ '--length': 3 } as CSSProperties}>
          <Digits>{number(hasRecord.filter(Boolean).length)}</Digits>
        </strong>
        {text('start.recordsOf', { runs: runs.length })}
      </p>
    </BarsScene>
  );
}

function LanguagesScene({ setting }: { setting: Setting | undefined }) {
  if (setting?.kind !== 'options') return null;
  const { options, value } = setting;
  return (
    <BarsScene {...languageBars(options.map(({ id }) => id), value)}>
      <p className="menu-plate">
        <strong style={{ '--length': 3 } as CSSProperties}>{value.slice(0, 2).toUpperCase()}</strong>
        {options.find(({ id }) => id === value)?.name}
      </p>
    </BarsScene>
  );
}

/** What the person has done in a run. */
function RunScene({ chosen, standing }: { chosen: Scenario; standing: Standing | undefined }) {
  if (chosen.run === 'sprint') return <Stopwatch durationMs={chosen.durationMs} standing={standing} />;
  const isClimb = chosen.run === 'climb';
  const steps = isClimb ? chosen.rungs.length : chosen.track.length;
  // Before the first run, the person is on the first step. Without the reading, nobody knows.
  const reached = standing === undefined ? 0 : ((isClimb ? standing.rung : standing.value) ?? 1);
  return (
    <div className="menu-scene" data-run={chosen.run} aria-hidden="true">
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
function EvolutionScene({ training, progress, hasStarted }: KnownTraining) {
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

/** How long the run is, and its record. */
function Stopwatch({ durationMs, standing }: { durationMs: number; standing: Standing | undefined }) {
  const { text, number } = useI18n();
  return (
    <div className="menu-scene" data-run="sprint" aria-hidden="true">
      <div className="menu-plates">
        <p className="menu-plate">
          <strong>
            <Digits>{clockText(secondsLeft(durationMs, 0))}</Digits>
          </strong>
        </p>
        {standing === undefined ? null : (
          <p className="menu-plate">{standing.value === null ? text('start.noRecord') : `${text('start.record')} ${number(standing.value)}`}</p>
        )}
      </div>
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
