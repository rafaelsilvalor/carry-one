import { memo } from 'react';
import type { Climb, EndedClimb } from '../../core/engine/climb';
import { rungAt } from '../../core/engine/rungList';
import { hasFullSpeed } from '../../core/engine/scoring';
import type { ClimbScenario } from '../../core/scenario/loadScenario';
import { useI18n, type I18n } from '../i18n/useI18n';
import { Digits } from './Digits';
import type { LeaveTexts } from './LeaveDialog';
import { RunScreen, type Praise } from './RunScreen';
import { isPartyStreak, mistakesLeft, startView, type Feedback } from './runView';

interface Props {
  scenario: ClimbScenario;
  /** Give the screen a `key` with the seed: another seed is another run. */
  seed: string;
  /**
   * As soon as the run ends, still under the last feedback, so closing the page there loses nothing.
   * React can repeat it with the same run.
   */
  onFinish(run: EndedClimb): void;
  /** Once, after the last feedback or on leaving. */
  onEnd(run: EndedClimb): void;
}

const leaveTexts: LeaveTexts = {
  question: 'run.leaveQuestion',
  warning: 'run.leaveWarning',
  stay: 'run.stay',
  leave: 'run.leave',
};

export function ClimbScreen({ scenario, seed, onFinish, onEnd }: Props) {
  return (
    <RunScreen<Climb>
      start={() => startView({ scenario, seed })}
      leaveTexts={leaveTexts}
      corner={({ run }) => <Corner run={run} />}
      praise={praise}
      onAnswer={(run) => {
        if (run.state === 'ended') onFinish(run);
      }}
      onEnd={onEnd}
    />
  );
}

/** The run only changes with an answer, so typing draws nothing here. */
const Corner = memo(function Corner({ run }: { run: Climb }) {
  const { number, text } = useI18n();
  return (
    <>
      <p className="run-streak">
        {text('run.streak')} <Digits>{number(run.streak)}</Digits>
      </p>
      <p className="run-mistakes">
        {text('run.mistakesLeft')} <Digits>{number(mistakesLeft(run))}</Digits>
      </p>
      <p className="run-points">
        {text('run.points')} <Digits>{number(run.points)}</Digits>
      </p>
    </>
  );
});

function praise({ text }: I18n, { run, given, moment }: Feedback): Praise {
  const { points } = given;
  const headlines = [
    ...(moment === 'rung' ? [text('run.rungUp', { rung: run.rung })] : []),
    ...(isPartyStreak(run) ? [text('run.inARow', { streak: run.streak })] : []),
  ];
  const { refMs } = rungAt(run.scenario, given.rung);
  const isGreat = hasFullSpeed(run.scenario.scoring, { refMs, latencyMs: given.attempt.latencyMs });
  return { note: text('run.gain', { points }), isGreat, said: [text('run.saidHit', { points }), ...headlines].join('. '), headlines };
}
