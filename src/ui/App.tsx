import { useEffect, useState } from 'react';
import type { EndedClimb } from '../core/engine/climb';
import type { EndedSprint } from '../core/engine/sprint';
import type { ClimbScenario, Scenario, SprintScenario, TrainingScenario } from '../core/scenario/loadScenario';
import type { Look } from '../storage/answerFormat';
import { calendarDay } from '../storage/calendarDay';
import { readChoiceId, readSprintId, saveChoiceId, saveSprintId } from '../storage/settings';
import { CreditsScreen } from './credits/CreditsScreen';
import { EvolutionScreen } from './evolution/EvolutionScreen';
import { useI18n } from './i18n/useI18n';
import { LanguagePicker } from './LanguagePicker';
import { MusicPicker } from './music/MusicPicker';
import type { TrackName } from './music/tracks';
import { useMusic } from './music/useMusic';
import { randomId } from './randomId';
import { keepRun, type Keeping } from './result/keepRun';
import { ResultScreen } from './result/ResultScreen';
import { ClimbScreen } from './run/ClimbScreen';
import { SprintScreen } from './run/SprintScreen';
import { scenarioFiles } from './scenarioFiles';
import { SoundToggle } from './sound/SoundToggle';
import { chooseScenario, loadRuns } from './start/runs';
import { StartScreen } from './start/StartScreen';
import { ThemePicker } from './theme/ThemePicker';
import { TiltPicker } from './theme/TiltPicker';
import { useTheme } from './theme/useTheme';
import { TrainingFlow } from './training/TrainingFlow';
import { loadTraining } from './training/trainingView';
import { MotionPicker } from './water/MotionPicker';

type Screen =
  | { name: 'start'; isReturning: boolean; isOnEvolution?: boolean }
  | { name: 'run'; scenario: ClimbScenario | SprintScenario; seed: string; day: number; look: Look | undefined }
  | { name: 'result'; run: EndedClimb | EndedSprint; keeping: Keeping | null }
  | { name: 'training'; training: TrainingScenario }
  | { name: 'evolution'; training: TrainingScenario }
  | { name: 'credits' };

const trackOf: Record<Exclude<Screen['name'], 'run'>, TrackName> = { start: 'menu', credits: 'menu', result: 'result', training: 'training', evolution: 'result' };

const { climbs, sprints, errors } = loadRuns(scenarioFiles);
const training = loadTraining(scenarioFiles);
/** What can set a record. */
const recordRuns = [...climbs, ...sprints];
/** The Training comes last, so the first visit starts on the easiest climb. */
const choices: readonly Scenario[] = [...recordRuns, ...(training === undefined ? [] : [training])];
if (errors.length > 0) console.error('Refused scenarios:', errors);

export function App() {
  const { text } = useI18n();
  const { look } = useTheme();
  const [screen, setScreen] = useState<Screen>({ name: 'start', isReturning: false });
  const [choiceId, setChoiceId] = useState(readChoiceId);
  const { play: playTrack } = useMusic();
  const track = screen.name === 'run' ? screen.scenario.run : trackOf[screen.name];
  useEffect(() => playTrack(track), [playTrack, track]);
  const chosen = chooseScenario(choices, choiceId);
  /** The difficulty that the line of the Sprint opens, also after another choice. */
  const [sprintId, setSprintId] = useState(readSprintId);
  const choose = ({ id, run }: Scenario) => {
    if (run === 'sprint') {
      saveSprintId(id);
      setSprintId(id);
    }
    saveChoiceId(id);
    setChoiceId(id);
  };
  const toStart = () => setScreen({ name: 'start', isReturning: true });
  const play = (scenario: Scenario) =>
    setScreen(
      scenario.run === 'training'
        ? { name: 'training', training: scenario }
        : { name: 'run', scenario, seed: randomId(2), day: calendarDay(new Date()), look },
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
          lastSprint={sprintId}
          onChoose={choose}
          isReturning={screen.isReturning}
          onPlay={() => play(chosen)}
          onEvolution={training === undefined ? undefined : () => setScreen({ name: 'evolution', training })}
          isOnEvolution={screen.isOnEvolution}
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
      return screen.scenario.run === 'sprint' ? (
        <SprintScreen
          key={screen.seed}
          scenario={screen.scenario}
          seed={screen.seed}
          onFinish={(run) => keepRun(run, screen.day, screen.look)}
          onEnd={(run) => setScreen({ name: 'result', run, keeping: keepRun(run, screen.day, screen.look) })}
        />
      ) : (
        <ClimbScreen
          key={screen.seed}
          scenario={screen.scenario}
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
    case 'evolution':
      return (
        <EvolutionScreen
          training={screen.training}
          runs={recordRuns}
          onTrain={() => setScreen({ name: 'training', training: screen.training })}
          onStart={() => setScreen({ name: 'start', isReturning: true, isOnEvolution: true })}
        />
      );
    case 'credits':
      return <CreditsScreen onStart={toStart} />;
    case 'training':
      return <TrainingFlow scenario={screen.training} onStart={toStart} />;
  }
}
