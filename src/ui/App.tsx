import { useState } from 'react';
import type { EndedClimb } from '../core/engine/climb';
import { loadScenario } from '../core/scenario/loadScenario';
import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';
import { RunScreen } from './run/RunScreen';
import { scenarioFiles } from './scenarioFiles';
import { SoundToggle } from './sound/SoundToggle';

type Screen = { name: 'start' } | { name: 'run'; seed: string } | { name: 'end'; run: EndedClimb };

const loaded = loadScenario(scenarioFiles, 'climb-add-sub');
if (!loaded.ok) console.error('Refused scenario:', loaded.errors);

/** Not randomUUID, which only exists on https and localhost: a phone may open the game by its address. */
function newSeed(): string {
  return crypto.getRandomValues(new Uint32Array(2)).join('-');
}

export function App() {
  const { text } = useI18n();
  const [screen, setScreen] = useState<Screen>({ name: 'start' });

  if (loaded.ok && screen.name === 'run') {
    const { seed } = screen;
    return (
      <RunScreen key={seed} scenario={loaded.scenario} seed={seed} onEnd={(run) => setScreen({ name: 'end', run })} />
    );
  }
  return (
    <main>
      <h1>{text('app.name')}</h1>
      {screen.name === 'end' ? <p>{text('end.total', { points: screen.run.result.total })}</p> : null}
      <p>
        <button
          type="button"
          autoFocus
          disabled={!loaded.ok}
          // Enter still held from the last answer would start another run.
          onKeyDown={(event) => event.repeat && event.preventDefault()}
          onClick={() => setScreen({ name: 'run', seed: newSeed() })}
        >
          {text(screen.name === 'end' ? 'end.again' : 'start.play')}
        </button>
      </p>
      <LanguagePicker /> <SoundToggle />
    </main>
  );
}
