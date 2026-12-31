import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Tool } from '../../core/engine/tools';
import type { TrainingProgress } from '../../core/engine/trainingProgress';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { KnownProgress } from '../../storage/training';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import '../screens.css';
import { failureOf } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { roomForTools } from '../run/tools';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useMedia } from '../useMedia';
import { Water, WaterEdge } from '../water/Water';
import { DamagedEntries } from './DamagedEntries';
import { loadProgress } from './keepTraining';
import { ToolPicker } from './ToolPicker';
import './training.css';
import { aimOf, levelNumber } from './trainingView';
import { skillName } from '../result/resultView';

interface Props {
  scenario: TrainingScenario;
  /** Whether the person has just said no to the placement test, or done it. */
  hasDecided: boolean;
  /** Straight on to the test, unless the progress cannot be read. */
  goesToTest?: boolean | undefined;
  /** The ones to take, in the order they were chosen. */
  tools: readonly Tool[];
  onTools(chosen: readonly Tool[]): void;
  onTrain(progress: TrainingProgress): void;
  onTest(known: KnownProgress): void;
  onStart(): void;
}

type Read = { known: KnownProgress } | { failure: StorageFailure };

/** Before a run: the level where the person is, and the placement test, first for who never trained. */
export function TrainingHome({ scenario, hasDecided, goesToTest = false, tools, onTools, onTrain, onTest, onStart }: Props) {
  const { text, pick } = useI18n();
  const hasTools = useMedia(roomForTools);
  const [read, setRead] = useState<Read | null>(null);
  /** Another number reads the progress again. */
  const [reading, setReading] = useState(0);
  /** False again once the person has gone somewhere else, or a slow read would bring the run over it. */
  const isWaitingToTrain = useRef(false);
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const mainButton = useRef<HTMLButtonElement>(null);
  const known = read !== null && 'known' in read ? read.known : null;
  const isNew = known !== null && !known.hasStarted;
  const offersTest = isNew && !hasDecided;

  useEffect(() => {
    let isCurrent = true;
    loadProgress(scenario).then(
      (progress) => isCurrent && setRead({ known: progress }),
      (error: unknown) => isCurrent && setRead({ failure: failureOf(error) }),
    );
    return () => {
      isCurrent = false;
    };
  }, [scenario, reading]);

  const test = useEffectEvent(onTest);
  useEffect(() => {
    if (goesToTest && known !== null) test(known);
  }, [goesToTest, known]);

  const retry = () => {
    setRead(null);
    setReading((count) => count + 1);
  };

  /** Another tab may have moved on since this screen was read. */
  const train = () => {
    if (isWaitingToTrain.current) return;
    isWaitingToTrain.current = true;
    loadProgress(scenario).then(
      ({ progress }) => isWaitingToTrain.current && onTrain(progress),
      (error: unknown) => {
        isWaitingToTrain.current = false;
        setRead({ failure: failureOf(error) });
      },
    );
  };

  const goTo = (go: () => void) => {
    isWaitingToTrain.current = false;
    go();
  };

  return (
    <main className="screen training-home" onClickCapture={ignoreEarlyPress}>
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        {known === null ? (
          <>
            <h1 className="training-name">{pick(scenario.name)}</h1>
            {read !== null && 'failure' in read ? (
              <StorageProblem what="training.readFailed" failure={read.failure} onRetry={retry} />
            ) : (
              <p role="status">{text('training.reading')}</p>
            )}
          </>
        ) : (
          <>
            <h1 className="training-level">
              {text(isNew ? 'training.startsAt' : 'training.youAreAt', { level: levelNumber(scenario, known.progress.level) })}{' '}
              <strong>{text(skillName(known.progress.level))}</strong>
            </h1>
            {/* The focus goes to the button, which brings this to a screen reader. */}
            <div id="training-about" className="training-about">
              <p>{pick(scenario.description)}</p>
              {offersTest ? <p className="prose">{text('training.testFirst')}</p> : null}
              <p className="prose">
                <Texts texts={[aimOf(scenario, known.progress)]} />
              </p>
              <p className="prose">{text('training.how')}</p>
              <DamagedEntries count={known.unreadable} />
            </div>
            {hasTools ? <ToolPicker chosen={tools} onChange={onTools} /> : null}
          </>
        )}
      </div>
      <div className="screen-actions">
        {known === null ? null : offersTest ? (
          <>
            <PlayButton ref={mainButton} describedBy="training-about" onPlay={() => goTo(() => onTest(known))}>
              {text('training.takeTest')}
            </PlayButton>
            <button type="button" className="to-start" onClick={train}>
              {text('training.withoutTest')}
            </button>
          </>
        ) : (
          <>
            <PlayButton ref={mainButton} describedBy="training-about" onPlay={train}>
              {text('training.start')}
            </PlayButton>
            <button type="button" className="to-start" onClick={() => goTo(() => onTest(known))}>
              {text(known.hasTested ? 'training.redoTest' : 'training.takeTest')}
            </button>
          </>
        )}
        <button type="button" className="to-start" data-back onClick={() => goTo(onStart)}>
          {text('result.toStart')}
        </button>
      </div>
    </main>
  );
}
