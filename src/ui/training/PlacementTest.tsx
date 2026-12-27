import { memo, useRef, useState } from 'react';
import { leavePlacement, type EndedPlacement, type Placement } from '../../core/engine/placement';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import { calendarDay } from '../../storage/calendarDay';
import { useI18n } from '../i18n/useI18n';
import { randomId } from '../randomId';
import { Digits } from '../run/Digits';
import type { LeaveTexts } from '../run/LeaveDialog';
import { RunScreen } from '../run/RunScreen';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { keepPlacement, type TrainingKept } from './keepTraining';
import { PlacementEnd } from './PlacementEnd';
import { PlacementIntro } from './PlacementIntro';
import { openPlacement, placeIn, type PlaceInTest } from './placementView';

interface Props {
  scenario: TrainingScenario;
  /**
   * Once, when the person skips the test or closes its end. What was measured is already kept, so
   * `loadProgress` says where the Training starts.
   */
  onDone(): void;
}

type Screen =
  | { name: 'intro' }
  | { name: 'run'; seed: string; day: number }
  | { name: 'end'; run: EndedPlacement; keeping: Promise<TrainingKept> };

/** The whole placement test: what it is, the questions, and where the Training starts. */
export function PlacementTest({ scenario, onDone }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'intro' });
  const isDone = useRef(false);
  const finish = () => {
    if (isDone.current) return;
    isDone.current = true;
    onDone();
  };

  switch (screen.name) {
    case 'intro':
      return (
        <PlacementIntro
          scenario={scenario}
          onStart={() => setScreen({ name: 'run', seed: randomId(2), day: calendarDay(new Date()) })}
          onSkip={finish}
        />
      );
    case 'run': {
      const { seed, day } = screen;
      return (
        <PlacementRun
          key={seed}
          scenario={scenario}
          seed={seed}
          onAnswer={(run) => void keepPlacement(entryOf(run, day), { isOver: false })}
          onEnd={(run) => setScreen({ name: 'end', run, keeping: keepPlacement(entryOf(run, day)) })}
        />
      );
    }
    case 'end':
      return <PlacementEnd run={screen.run} keeping={screen.keeping} onContinue={finish} />;
  }
}

/** In the middle, it is what leaving now would keep. */
function entryOf(run: Placement, day: number): Parameters<typeof keepPlacement>[0] {
  const { result, answers } = leavePlacement(run);
  return { ...result, day, answers };
}

const leaveTexts: LeaveTexts = {
  question: 'placement.leaveQuestion',
  warning: 'placement.leaveWarning',
  stay: 'placement.stay',
  leave: 'placement.leave',
};

interface RunProps {
  scenario: TrainingScenario;
  seed: string;
  onAnswer(run: Placement): void;
  onEnd(run: EndedPlacement): void;
}

function PlacementRun({ scenario, seed, onAnswer, onEnd }: RunProps) {
  // The keys come where the button to start was, so the second tap of a double one would type a digit.
  const ignoreEarlyTap = useEarlyPressGuard(true);
  return (
    <div onPointerDownCapture={ignoreEarlyTap}>
      <RunScreen<Placement>
        start={() => openPlacement(scenario, seed)}
        leaveTexts={leaveTexts}
        corner={(view) => <Corner {...placeIn(view)} questions={scenario.placement.questions} />}
        praise={({ text }) => ({ note: text('placement.hit'), said: text('placement.hit'), headlines: [] })}
        onAnswer={onAnswer}
        onEnd={onEnd}
      />
    </div>
  );
}

const Corner = memo(function Corner({ level, question, questions }: PlaceInTest & { questions: number }) {
  const { text } = useI18n();
  return (
    <>
      <p>
        <Digits>{text('placement.level', { level })}</Digits>
      </p>
      <p>
        <Digits>{text('placement.question', { question, questions })}</Digits>
      </p>
    </>
  );
});
