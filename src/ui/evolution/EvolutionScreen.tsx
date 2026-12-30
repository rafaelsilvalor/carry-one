import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SkillTag } from '../../core/engine/question';
import { recentWeeks, shownWeeks } from '../../core/telemetry/evolution';
import type { ClimbScenario, SprintScenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { KnownEvolution } from '../../storage/evolution';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { skillName } from '../result/resultView';
import '../screens.css';
import { failureOf } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { DamagedEntries } from '../training/DamagedEntries';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { Water, WaterEdge } from '../water/Water';
import './evolution.css';
import { statusOf } from './evolutionView';
import { LevelMap, MapKey } from './LevelMap';
import { LevelWeeks } from './LevelWeeks';
import { loadEvolution } from './loadEvolution';
import { Records } from './Records';

interface Props {
  training: TrainingScenario;
  /** What can set a record. */
  runs: readonly (ClimbScenario | SprintScenario)[];
  onTrain(): void;
  onStart(): void;
}

type Read = { known: KnownEvolution } | { failure: StorageFailure };
const tabs = ['levels', 'records'] as const;
/** The tide is at the top when every level is mastered. */
const fullTide = 10;

/** What the person masters, how each level goes and the records. It only reads: nothing is stored here. */
export function EvolutionScreen({ training, runs, onTrain, onStart }: Props) {
  const { text } = useI18n();
  const [read, setRead] = useState<Read | null>(null);
  /** Another number reads it again. */
  const [reading, setReading] = useState(0);
  const [tab, setTab] = useState<(typeof tabs)[number]>('levels');
  /** `null` is the level where the person is. */
  const [chosen, setChosen] = useState<SkillTag | null>(null);
  const mainButton = useRef<HTMLButtonElement>(null);
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const known = read !== null && 'known' in read ? read.known : null;

  // A phone comes here from the end of the start.
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, []);

  useEffect(() => {
    let isCurrent = true;
    loadEvolution(training, runs).then(
      (loaded) => isCurrent && setRead({ known: loaded }),
      (error: unknown) => isCurrent && setRead({ failure: failureOf(error) }),
    );
    return () => {
      isCurrent = false;
    };
  }, [training, runs, reading]);

  const retry = () => {
    setRead(null);
    setReading((count) => count + 1);
    mainButton.current?.focus({ preventScroll: true });
  };

  // A click on the water leaves the keyboard nowhere.
  const onClick = () => {
    if (document.activeElement === document.body) mainButton.current?.focus({ preventScroll: true });
  };

  const { mastered = 0, levels = [] } = known?.evolution ?? {};
  return (
    <main className="screen evolution" onClickCapture={ignoreEarlyPress} onClick={onClick} onKeyDown={({ key }) => key === 'Escape' && onStart()}>
      <Water isOpen streak={(fullTide * mastered) / Math.max(1, levels.length)} />
      <WaterEdge />
      <div className="screen-body" data-tab={tab}>
        <header>
          <h1>{text('evolution.title')}</h1>
          {tabs.map((name) => (
            <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}>
              {text(`evolution.${name}`)}
            </button>
          ))}
        </header>
        {known === null ? (
          <div className="evolution-detail">
            {read !== null && 'failure' in read ? (
              <StorageProblem what="evolution.readFailed" failure={read.failure} onRetry={retry} />
            ) : (
              <p role="status">{text('evolution.reading')}</p>
            )}
          </div>
        ) : tab === 'levels' ? (
          <Levels known={known} chosen={chosen} onChoose={setChosen} />
        ) : (
          <Records runs={runs} records={known.records} />
        )}
      </div>
      <div className="screen-actions">
        <PlayButton ref={mainButton} onPlay={onTrain}>
          {text('training.start')}
        </PlayButton>
        <button type="button" className="to-start" onClick={onStart}>
          {text('result.toStart')}
        </button>
      </div>
    </main>
  );
}

function Levels({ known, chosen, onChoose }: { known: KnownEvolution; chosen: SkillTag | null; onChoose(skill: SkillTag): void }) {
  const { text, number } = useI18n();
  const { evolution, hasStarted, unreadable } = known;
  const { levels, mastered, gain } = evolution;
  const level = levels.find(({ skill, isCurrent }) => (chosen === null ? isCurrent : skill === chosen)) ?? levels[0];
  if (level === undefined) return null;
  return (
    <>
      <div className="evolution-sum">
        {gain === null ? null : (
          <>
            <p className="evolution-gain">{text('evolution.gain', { percent: gain.percent, weeks: recentWeeks })}</p>
            <p className="prose">{text('evolution.gainAbout', { before: shownWeeks - recentWeeks, levels: gain.levels })}</p>
          </>
        )}
        <p className="evolution-mastered">
          <strong>{number(mastered)}</strong> <span>{text('evolution.masteredOf', { levels: levels.length })}</span>
        </p>
      </div>
      <LevelMap evolution={evolution} chosen={level.skill} onChoose={onChoose} />
      <MapKey />
      <section className="evolution-detail" aria-label={text('evolution.level')}>
        <div className="evolution-band">
          <h2 className="evolution-name">
            {number(level.number)}. {text(skillName(level.skill))}
          </h2>
          <p className="prose">
            <Texts texts={statusOf(level, evolution)} />
          </p>
        </div>
        <LevelWeeks level={level} />
        {hasStarted ? null : <p className="prose">{text('evolution.howToFill')}</p>}
        <DamagedEntries count={unreadable} />
      </section>
    </>
  );
}
