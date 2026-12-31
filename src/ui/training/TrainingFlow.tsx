import { useState } from 'react';
import type { EndedTraining, TrainingStart } from '../../core/engine/training';
import type { Tool } from '../../core/engine/tools';
import type { TrainingProgress } from '../../core/engine/trainingProgress';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import type { Look } from '../../storage/answerFormat';
import { calendarDay } from '../../storage/calendarDay';
import { readTools, saveTools } from '../../storage/settings';
import { randomId } from '../randomId';
import { useTheme } from '../theme/useTheme';
import { keepTraining, loadProgress, type TrainingKept } from './keepTraining';
import { PlacementTest } from './PlacementTest';
import { TrainingEnd } from './TrainingEnd';
import { TrainingHome } from './TrainingHome';
import { TrainingRun } from './TrainingRun';

interface Props {
  scenario: TrainingScenario;
  /** Straight to the placement test, once the progress is read. */
  goesToTest?: boolean | undefined;
  /** Back to the start of the game. */
  onStart(): void;
}

type Screen =
  | { name: 'home'; hasDecided: boolean; goesToTest?: boolean }
  | { name: 'test'; hasProgress: boolean }
  | { name: 'run'; start: TrainingStart; look: Look | undefined }
  | { name: 'end'; run: EndedTraining; keeping: Promise<TrainingKept> };

/** Everything of the Training. Each run starts from what `loadProgress` says, and never from the run before. */
export function TrainingFlow({ scenario, goesToTest = false, onStart }: Props) {
  const [screen, setScreen] = useState<Screen>({ name: 'home', hasDecided: false, goesToTest });
  const { look } = useTheme();
  const [tools, setTools] = useState(readTools);
  const chooseTools = (chosen: readonly Tool[]) => {
    saveTools(chosen);
    setTools([...chosen]);
  };
  const train = (progress: TrainingProgress) =>
    setScreen({ name: 'run', start: { seed: randomId(2), today: calendarDay(new Date()), progress }, look });

  switch (screen.name) {
    case 'home':
      return (
        <TrainingHome
          scenario={scenario}
          hasDecided={screen.hasDecided}
          goesToTest={screen.goesToTest}
          tools={tools}
          onTools={chooseTools}
          onTrain={train}
          onTest={({ hasStarted }) => setScreen({ name: 'test', hasProgress: hasStarted })}
          onStart={onStart}
        />
      );
    case 'test':
      return (
        <PlacementTest
          scenario={scenario}
          hasProgress={screen.hasProgress}
          onDone={() => setScreen({ name: 'home', hasDecided: true })}
        />
      );
    case 'run':
      return (
        <TrainingRun
          key={screen.start.seed}
          scenario={scenario}
          start={screen.start}
          tools={tools}
          onAnswer={(run) => void keepTraining(run, { isOver: false, look: screen.look })}
          onEnd={(run) => setScreen({ name: 'end', run, keeping: keepTraining(run, { look: screen.look }) })}
        />
      );
    case 'end':
      return (
        <TrainingEnd
          run={screen.run}
          keeping={screen.keeping}
          onAgain={() => {
            loadProgress(scenario).then(
              ({ progress }) => train(progress),
              // The first screen reads it again, says what is wrong and lets the person retry.
              () => setScreen({ name: 'home', hasDecided: true }),
            );
          }}
          onStart={onStart}
        />
      );
  }
}
