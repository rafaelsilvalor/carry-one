import { memo } from 'react';
import { hasFullSpeed } from '../../core/engine/scoring';
import { levelOf } from '../../core/engine/trainingProgress';
import type { EndedTraining, Training, TrainingStart } from '../../core/engine/training';
import type { Tool } from '../../core/engine/tools';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import { useI18n, type I18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import type { LeaveTexts } from '../run/LeaveDialog';
import { RunScreen, type MistakeHelpSlot, type Praise } from '../run/RunScreen';
import { isPartyStreak, type Feedback } from '../run/runView';
import { FreshKeys } from './FreshKeys';
import { MistakeHelp } from './MistakeHelp';
import { levelNumber, openTraining } from './trainingView';

interface Props {
  scenario: TrainingScenario;
  /** Give the screen a `key` with the seed: another seed is another run. */
  start: TrainingStart;
  /** The ones the person chose, in any order. */
  tools: readonly Tool[];
  /** After each answer, with the run so far. React can repeat it. */
  onAnswer(run: Training): void;
  /** Once, after the last feedback or on leaving. */
  onEnd(run: EndedTraining): void;
}

const leaveTexts: LeaveTexts = {
  question: 'training.leaveQuestion',
  warning: 'training.leaveWarning',
  stay: 'training.stay',
  leave: 'training.leave',
};

export function TrainingRun({ scenario, start, tools, onAnswer, onEnd }: Props) {
  return (
    <FreshKeys>
      <RunScreen<Training>
        start={() => openTraining(scenario, start, tools)}
        leaveTexts={leaveTexts}
        corner={({ run }) => <Corner run={run} />}
        praise={praise}
        mistakeHelp={Help}
        onAnswer={onAnswer}
        onEnd={onEnd}
      />
    </FreshKeys>
  );
}

function Help({ feedback: { given }, isPaused, onContinue }: MistakeHelpSlot<Training>) {
  return <MistakeHelp question={given.question} typed={given.attempt.typed} isPaused={isPaused} onContinue={onContinue} />;
}

/** The run only changes with an answer, so typing draws nothing here. There is no clock on purpose. */
const Corner = memo(function Corner({ run }: { run: Training }) {
  const { number, text } = useI18n();
  return (
    <>
      <p className="run-streak">
        {text('run.streak')} <Digits>{number(run.streak)}</Digits>
      </p>
      <p className="run-level">
        <Digits>{text('training.level', { level: levelNumber(run.scenario, run.progress.level) })}</Digits>
      </p>
      <p className="run-points">
        {text('run.points')} <Digits>{number(run.points)}</Digits>
      </p>
    </>
  );
});

function praise({ text }: I18n, { run, given, moment }: Feedback<Training>): Praise {
  const { points } = given;
  const headlines = [
    ...(moment === 'rung' ? [text('training.level', { level: levelNumber(run.scenario, run.progress.level) })] : []),
    ...(isPartyStreak(run) ? [text('run.inARow', { streak: run.streak })] : []),
  ];
  const { refMs } = levelOf(run.scenario, given.question.skillTag);
  const isGreat = hasFullSpeed(run.scenario.scoring, { refMs, latencyMs: given.attempt.latencyMs });
  return { note: text('run.gain', { points }), isGreat, said: [text('run.saidHit', { points }), ...headlines].join('. '), headlines };
}
