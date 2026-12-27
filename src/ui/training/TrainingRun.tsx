import { memo } from 'react';
import type { EndedTraining, Training, TrainingStart } from '../../core/engine/training';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import { useI18n, type I18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import type { LeaveTexts } from '../run/LeaveDialog';
import { RunScreen, type Praise } from '../run/RunScreen';
import { isPartyStreak, type Feedback } from '../run/runView';
import { FreshKeys } from './FreshKeys';
import { levelNumber, openTraining } from './trainingView';

interface Props {
  scenario: TrainingScenario;
  /** Give the screen a `key` with the seed: another seed is another run. */
  start: TrainingStart;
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

export function TrainingRun({ scenario, start, onAnswer, onEnd }: Props) {
  return (
    <FreshKeys>
      <RunScreen<Training>
        start={() => openTraining(scenario, start)}
        leaveTexts={leaveTexts}
        corner={({ run }) => <Corner run={run} />}
        praise={praise}
        mistakeHelp={(_feedback, onContinue) => <MistakeHelpPlace onContinue={onContinue} />}
        onAnswer={onAnswer}
        onEnd={onEnd}
      />
    </FreshKeys>
  );
}

/** The place of the hint: src/ui/training/MistakeHelp. */
function MistakeHelpPlace({ onContinue }: { onContinue(): void }) {
  const { text } = useI18n();
  return (
    <button type="button" className="run-go-on" autoFocus onClick={onContinue}>
      {text('placement.continue')}
    </button>
  );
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
  return { note: text('run.gain', { points }), said: [text('run.saidHit', { points }), ...headlines].join('. '), headlines };
}
