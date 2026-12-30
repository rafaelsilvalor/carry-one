import { useEffect, useState } from 'react';
import type { EndedClimb } from '../core/engine/climb';
import type { ClimbScenario, TrainingScenario } from '../core/scenario/loadScenario';
import type { Look } from '../storage/answerFormat';
import { calendarDay } from '../storage/calendarDay';
import { readChoiceId, saveChoiceId } from '../storage/settings';
import { CreditsScreen } from './credits/CreditsScreen';
import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';
import { MusicPicker } from './music/MusicPicker';
import type { TrackName } from './music/tracks';
import { useMusic } from './music/useMusic';
import { randomId } from './randomId';
import { keepRun, type Keeping } from './result/keepRun';
import { ResultScreen } from './result/ResultScreen';
import { ClimbScreen } from './run/ClimbScreen';
import { scenarioFiles } from './scenarioFiles';
import { SoundToggle } from './sound/SoundToggle';
import { chooseScenario, loadClimbs, type PlayableScenario } from './start/climbs';
import { StartScreen } from './start/StartScreen';
import { ThemePicker } from './theme/ThemePicker';
import { TiltPicker } from './theme/TiltPicker';
import { useTheme } from './theme/useTheme';
import { TrainingFlow } from './training/TrainingFlow';
import { loadTraining } from './training/trainingView';
import { MotionPicker } from './water/MotionPicker';

type Screen =
  | { name: 'start'; isReturning: boolean }
  | { name: 'run'; climb: ClimbScenario; seed: string; day: number; look: Look | undefined }
  | { name: 'result'; run: EndedClimb; keeping: Keeping | null }
  | { name: 'training'; training: TrainingScenario }
  | { name: 'credits' };

const trackOf: Record<Screen['name'], TrackName> = { start: 'menu', credits: 'menu', run: 'climb', result: 'result', training: 'training' };

const { climbs, errors } = loadClimbs(scenarioFiles);
const training = loadTraining(scenarioFiles);
/** The Training comes last, so the first visit starts on the easiest climb. */
const choices: readonly PlayableScenario[] = training === undefined ? climbs : [...climbs, training];
if (errors.length > 0) console.error('Refused scenarios:', errors);

export function App() {
  const { text } = useI18n();
  const { look } = useTheme();
  const [screen, setScreen] = useState<Screen>({ name: 'start', isReturning: false });
  const [choiceId, setChoiceId] = useState(readChoiceId);
  const { play: playTrack } = useMusic();
  useEffect(() => playTrack(trackOf[screen.name]), [playTrack, screen.name]);
  const chosen = chooseScenario(choices, choiceId);
  const choose = ({ id }: PlayableScenario) => {
    saveChoiceId(id);
    setChoiceId(id);
  };
  const toStart = () => setScreen({ name: 'start', isReturning: true });
  const play = (scenario: PlayableScenario) =>
    setScreen(
      scenario.run === 'training'
        ? { name: 'training', training: scenario }
        : { name: 'run', climb: scenario, seed: randomId(2), day: calendarDay(new Date()), look },
    );

  if (chosen === undefined) {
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
          choices={choices}
          chosen={chosen}
          onChoose={choose}
          isReturning={screen.isReturning}
          onPlay={() => play(chosen)}
        >
          <LanguagePicker />
          <ThemePicker />
          <TiltPicker />
          <MotionPicker />
          <SoundToggle />
          <MusicPicker />
          <button type="button" onClick={() => setScreen({ name: 'credits' })}>
            {text('credits.title')}
          </button>
        </StartScreen>
      );
    case 'run':
      return (
        <ClimbScreen
          key={screen.seed}
          scenario={screen.climb}
          seed={screen.seed}
          onFinish={(run) => keepRun(run, screen.day, screen.look)}
          onEnd={(run) => setScreen({ name: 'result', run, keeping: keepRun(run, screen.day, screen.look) })}
        />
      );
    case 'result':
      return (
        <ResultScreen
          run={screen.run}
          keeping={screen.keeping}
          onPlay={() => play(screen.run.scenario)}
          onStart={toStart}
        />
      );
    case 'credits':
      return <CreditsScreen onStart={toStart} />;
    case 'training':
      return <TrainingFlow scenario={screen.training} onStart={toStart} />;
  }
}
