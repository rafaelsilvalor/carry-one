import { useState } from 'react';
import type { EndedClimb } from '../core/engine/climb';
import type { ClimbScenario } from '../core/scenario/loadScenario';
import { calendarDay } from '../storage/calendarDay';
import { readClimbId, saveClimbId } from '../storage/settings';
import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';
import { randomId } from './randomId';
import { keepRun, type Keeping } from './result/keepRun';
import { ResultScreen } from './result/ResultScreen';
import { ClimbScreen } from './run/ClimbScreen';
import { scenarioFiles } from './scenarioFiles';
import { SoundToggle } from './sound/SoundToggle';
import { chooseClimb, loadClimbs } from './start/climbs';
import { StartScreen } from './start/StartScreen';
import { TrainingFlow } from './training/TrainingFlow';
import { loadTraining } from './training/trainingView';

type Screen =
  | { name: 'start'; isReturning: boolean }
  | { name: 'run'; seed: string; day: number }
  | { name: 'result'; run: EndedClimb; keeping: Keeping | null }
  | { name: 'training' };

const { climbs, errors } = loadClimbs(scenarioFiles);
const training = loadTraining(scenarioFiles);
if (errors.length > 0) console.error('Refused scenarios:', errors);

export function App() {
  const { text } = useI18n();
  const [screen, setScreen] = useState<Screen>({ name: 'start', isReturning: false });
  const [climbId, setClimbId] = useState(readClimbId);
  const climb = chooseClimb(climbs, climbId);
  const choose = ({ id }: ClimbScenario) => {
    saveClimbId(id);
    setClimbId(id);
  };
  const toStart = () => setScreen({ name: 'start', isReturning: true });
  const play = () => setScreen({ name: 'run', seed: randomId(2), day: calendarDay(new Date()) });

  if (climb === undefined) {
    return (
      <main>
        <h1>{text('app.name')}</h1>
        <p>{text('start.scenarioFailed')}</p>
      </main>
    );
  }
  switch (screen.name) {
    case 'start':
      return (
        <StartScreen
          climbs={climbs}
          chosen={climb}
          onChoose={choose}
          isReturning={screen.isReturning}
          onPlay={play}
          training={training}
          onTraining={() => setScreen({ name: 'training' })}
        >
          <LanguagePicker />
          <SoundToggle />
        </StartScreen>
      );
    case 'run':
      return (
        <ClimbScreen
          key={screen.seed}
          scenario={climb}
          seed={screen.seed}
          onFinish={(run) => keepRun(run, screen.day)}
          onEnd={(run) => setScreen({ name: 'result', run, keeping: keepRun(run, screen.day) })}
        />
      );
    case 'result':
      return (
        <ResultScreen
          run={screen.run}
          keeping={screen.keeping}
          onPlay={play}
          onStart={toStart}
        />
      );
    case 'training':
      return training && <TrainingFlow scenario={training} onStart={toStart} />;
  }
}
