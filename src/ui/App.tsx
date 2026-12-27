import { useState } from 'react';
import type { EndedClimb } from '../core/engine/climb';
import { loadScenario } from '../core/scenario/loadScenario';
import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';
import { randomId } from './randomId';
import { keepRun, type Keeping } from './result/keepRun';
import { ResultScreen } from './result/ResultScreen';
import { RunScreen } from './run/RunScreen';
import { scenarioFiles } from './scenarioFiles';
import { SoundToggle } from './sound/SoundToggle';
import { StartScreen } from './start/StartScreen';

type Screen =
  | { name: 'start'; isReturning: boolean }
  | { name: 'run'; seed: string }
  | { name: 'result'; run: EndedClimb; keeping: Keeping | null };

const loaded = loadScenario(scenarioFiles, 'climb-add-sub');
if (!loaded.ok) console.error('Refused scenario:', loaded.errors);

export function App() {
  const { text } = useI18n();
  const [screen, setScreen] = useState<Screen>({ name: 'start', isReturning: false });
  const play = () => setScreen({ name: 'run', seed: randomId(2) });

  if (!loaded.ok || loaded.scenario.run !== 'climb') {
    return (
      <main>
        <h1>{text('app.name')}</h1>
        <p>{text('start.scenarioFailed')}</p>
      </main>
    );
  }
  const { scenario } = loaded;
  switch (screen.name) {
    case 'start':
      return (
        <StartScreen scenario={scenario} isReturning={screen.isReturning} onPlay={play}>
          <LanguagePicker />
          <SoundToggle />
        </StartScreen>
      );
    case 'run':
      return (
        <RunScreen
          key={screen.seed}
          scenario={scenario}
          seed={screen.seed}
          onFinish={keepRun}
          onEnd={(run) => setScreen({ name: 'result', run, keeping: keepRun(run) })}
        />
      );
    case 'result':
      return (
        <ResultScreen
          run={screen.run}
          keeping={screen.keeping}
          onPlay={play}
          onStart={() => setScreen({ name: 'start', isReturning: true })}
        />
      );
  }
}
