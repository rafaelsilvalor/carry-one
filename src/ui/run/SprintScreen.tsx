import { memo, useEffect, useState } from 'react';
import { hasFullSpeed } from '../../core/engine/scoring';
import type { EndedSprint, Sprint } from '../../core/engine/sprint';
import type { SprintScenario } from '../../core/scenario/loadScenario';
import { useI18n, type I18n } from '../i18n/useI18n';
import { Digits } from './Digits';
import type { LeaveTexts } from './LeaveDialog';
import { RunScreen, type Praise } from './RunScreen';
import type { Feedback } from './runView';
import { clockText, openSprint, secondsLeft, spokenSeconds } from './sprintView';

interface Props {
  scenario: SprintScenario;
  /** Give the screen a `key` with the seed: another seed is another run. */
  seed: string;
  /** As in `ClimbScreen`: as soon as an answer ends the run, still under its feedback. */
  onFinish(run: EndedSprint): void;
  /** Once, after the last feedback, when the time is over or on leaving. */
  onEnd(run: EndedSprint): void;
}

const leaveTexts: LeaveTexts = {
  question: 'run.leaveQuestion',
  warning: 'run.leaveWarning',
  stay: 'run.stay',
  leave: 'run.leave',
};

export function SprintScreen({ scenario, seed, onFinish, onEnd }: Props) {
  const { durationMs } = scenario;
  return (
    <RunScreen<Sprint>
      start={() => openSprint({ scenario, seed })}
      durationMs={durationMs}
      leaveTexts={leaveTexts}
      corner={({ run }, readElapsed) => (
        <>
          <Score streak={run.streak} points={run.points} />
          <Clock durationMs={durationMs} readElapsed={readElapsed} />
        </>
      )}
      praise={praise}
      onAnswer={(run) => {
        if (run.state === 'ended') onFinish(run);
      }}
      onEnd={onEnd}
    />
  );
}

const Score = memo(function Score({ streak, points }: { streak: number; points: number }) {
  const { number, text } = useI18n();
  return (
    <>
      <p className="run-streak">
        {text('run.streak')} <Digits>{number(streak)}</Digits>
      </p>
      <p className="run-points">
        {text('run.points')} <Digits>{number(points)}</Digits>
      </p>
    </>
  );
});

/** The only clock of the game. Each digit has its place, and only this is drawn again when a second goes. */
const Clock = memo(function Clock({ durationMs, readElapsed }: { durationMs: number; readElapsed: () => number }) {
  const { text } = useI18n();
  const [left, setLeft] = useState(() => secondsLeft(durationMs, 0));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const elapsedMs = readElapsed();
      setLeft(secondsLeft(durationMs, elapsedMs));
      // Right after the next whole second, so none is skipped.
      timer = setTimeout(tick, elapsedMs === 0 ? 50 : 1000 - (elapsedMs % 1000) + 1);
    };
    tick();
    return () => clearTimeout(timer);
  }, [durationMs, readElapsed]);
  const spoken = spokenSeconds(durationMs, left);
  return (
    <>
      <p className="run-clock">
        {text('run.timeLeft')} <Digits>{clockText(left)}</Digits>
      </p>
      {/* A screen reader can read the clock, and only hears these few moments. */}
      <div className="sr-only" aria-live="polite">
        {spoken === null ? '' : text('run.saidTimeLeft', { seconds: spoken })}
      </div>
    </>
  );
});

function praise({ text }: I18n, { run, given }: Feedback<Sprint>): Praise {
  const { points, question, attempt } = given;
  const refMs = run.scenario.levels.find(({ skill }) => skill === question.skillTag)?.refMs ?? 0;
  const isGreat = hasFullSpeed(run.scenario.scoring, { refMs, latencyMs: attempt.latencyMs });
  return { note: text('run.gain', { points }), isGreat, said: text('run.saidHit', { points }), headlines: [] };
}
