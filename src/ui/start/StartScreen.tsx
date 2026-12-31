import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import type { TrainingProgress } from '../../core/engine/trainingProgress';
import type { Scenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { readRecordReached } from '../recordTotal';
import { saveEarlier } from '../result/unsaved';
import '../screens.css';
import { failureOf, type ScreenText } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { loadProgress } from '../training/keepTraining';
import { levelNumber } from '../training/trainingView';
import { useTheme } from '../theme/useTheme';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useMotion } from '../water/motion';
import { Water, WaterEdge } from '../water/Water';
import { downloadFile } from './downloadFile';
import { exportHistory, importHistory } from './history';
import './menu.css';
import { EvolutionScene, MenuScene } from './MenuScene';
import { rowsOf } from './runs';
import { RunPicker, type OtherRow, type Standing, type Standings } from './RunPicker';

interface StandingsRead {
  standings: Standings;
  /** Of the records. The Training says its own when the person goes there. */
  failure: StorageFailure | null;
  /** Of the Training, for the scene of the progress. It comes after the records. */
  progress?: { training: TrainingScenario; progress: TrainingProgress; hasStarted: boolean } | undefined;
}

/** The words of the wait are painted before a large file holds the page, and heard between two equal reports. */
const waitingMs = 200;
/** How long the water takes to cover the menu: `menu-cover` in menu.css. */
const coverMs = 320;

interface Props {
  choices: readonly Scenario[];
  chosen: Scenario;
  /** The id of the difficulty that the Sprint opens, when another run is chosen. */
  lastSprint: string | null;
  onChoose(choice: Scenario): void;
  /** From another screen, whose last press may still be coming. */
  isReturning: boolean;
  onPlay(): void;
  /** Undefined when the game has no Training, which is what it measures. */
  onEvolution: (() => void) | undefined;
  /** Coming back from there, so the menu is where the person left it. */
  isOnEvolution?: boolean | undefined;
  /** The preferences: language, theme, sound. */
  children: ReactNode;
}

export function StartScreen({ choices, chosen, lastSprint, onChoose, isReturning, onPlay, onEvolution, isOnEvolution = false, children }: Props) {
  const { text } = useI18n();
  const [read, setRead] = useState<StandingsRead | null>(null);
  /** Another number reads them again. */
  const [reading, setReading] = useState(0);
  const [report, setReport] = useState<ScreenText[]>([]);
  const ignoreEarlyPress = useEarlyPressGuard(isReturning);
  const playButton = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const options = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  /**
   * A row of the menu that is not a run. Also the settings while one of the options has the focus, so choosing a
   * theme with a menu does not hide them.
   */
  const [other, setOther] = useState<OtherRow['id'] | null>(isOnEvolution ? 'evolution' : null);
  const isInSettings = other === 'settings';
  const setInSettings = () => setOther('settings');
  const [isLeaving, setLeaving] = useState(false);
  const isMenu = useTheme().water !== undefined;
  const open = isMenu && other === 'evolution' && onEvolution !== undefined ? onEvolution : onPlay;
  const leave = useEffectEvent(open);
  const isStill = useMotion()[0].pace === 'still';

  useEffect(() => {
    let isCurrent = true;
    const readAll = async () => {
      // First, or a run that could not be saved would be missing from the record.
      await saveEarlier();
      const { standings, failure } = await readRecords(choices);
      if (!isCurrent) return;
      setRead((before) => ({ ...before, standings: new Map([...(before?.standings ?? []), ...standings]), failure }));
      // After the records are on the screen: it goes through every run, and takes longer with the years.
      const { levels, progress } = await readLevels(choices);
      if (isCurrent) setRead((now) => now && { ...now, standings: new Map([...now.standings, ...levels]), progress });
    };
    void readAll();
    return () => {
      isCurrent = false;
    };
  }, [choices, reading]);

  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(leave, coverMs);
    return () => clearTimeout(timer);
  }, [isLeaving]);

  const showWaiting = (key: MessageKey) => {
    setReport([{ key }]);
    return new Promise((resolve) => setTimeout(resolve, waitingMs));
  };

  const onFile = async (input: HTMLInputElement) => {
    const [picked] = input.files ?? [];
    if (picked === undefined) return;
    await showWaiting('history.importing');
    const { report: outcome, mayLose } = await importHistory(picked);
    setReport(outcome);
    // The same file, once corrected, can be chosen again.
    input.value = '';
    setReading((count) => count + 1);
    if (await mayLose) {
      setReport((current) => (current === outcome ? [...outcome, { key: 'storage.mayLose' }] : current));
    }
  };

  /** The browser only opens its window for a key, a click or a touch, and never for a pad. */
  const onImport = () => {
    if (navigator.userActivation?.isActive === false) setReport([{ key: 'history.importByHand' }]);
    else file.current?.click();
  };

  const onExport = async () => {
    await showWaiting('history.exporting');
    setReport(await exportHistory(downloadFile));
  };

  const retry = () => {
    setRead(null);
    setReading((count) => count + 1);
    // The button that was pressed goes away, and would leave the keyboard nowhere.
    playButton.current?.focus({ preventScroll: true });
  };

  const choose = (choice: Scenario) => {
    setOther(null);
    onChoose(choice);
  };

  const onAction = () => {
    if (isMenu && isInSettings) options.current?.querySelector<HTMLElement>('select, button, input')?.focus();
    else if (isMenu && !isStill) setLeaving(true);
    else open();
  };

  /** The arrows also work from the action, which has the focus, and Escape comes back from the options. */
  const onMenuKey = (event: KeyboardEvent) => {
    const { target, key } = event;
    // Until the next frame, what became inert still has the focus.
    if (isLeaving || !(target instanceof HTMLElement)) return;
    const isInOptions = options.current?.contains(target) ?? false;
    if (key === 'Escape' && isInOptions) {
      event.preventDefault();
      return playButton.current?.focus({ preventScroll: true });
    }
    const across = { ArrowRight: 1, ArrowLeft: -1 }[key];
    const step = across ?? { ArrowDown: 1, ArrowUp: -1 }[key];
    if (step === undefined || isInOptions) return;
    if (key === 'ArrowRight' && isInSettings) {
      event.preventDefault();
      return onAction();
    }
    // Up and down go through the list, and the sides through the difficulties of the Sprint.
    const rows = [...(page.current?.querySelectorAll<HTMLInputElement>(across === undefined ? '.choice input' : '.levels input') ?? [])];
    if (rows.length === 0) return;
    event.preventDefault();
    const next = rows[(rows.findIndex(({ checked }) => checked) + step + rows.length) % rows.length];
    // With the focus, a screen reader says the new choice aloud.
    next?.focus({ preventScroll: true });
    next?.click();
  };

  /** A click on what is already chosen opens it. */
  const wasChosen = useRef(false);
  const onMenuClick = (event: MouseEvent) => {
    const { target, detail } = event;
    if (detail === 1 && wasChosen.current && target instanceof HTMLElement && target.closest('.choice')) {
      // Or the label would take the focus back from the options.
      event.preventDefault();
      playButton.current?.click();
    }
    wasChosen.current = false;
    // A click on the water leaves the keyboard nowhere.
    if (document.activeElement === document.body) playButton.current?.focus({ preventScroll: true });
  };

  const otherRows = (['evolution', 'settings'] as const)
    .filter((id) => id === 'settings' || onEvolution !== undefined)
    .map((id): OtherRow => ({ id, isChosen: other === id, onChoose: () => setOther(id) }));

  return (
    <main
      ref={page}
      className="screen start"
      data-still={isStill ? '' : undefined}
      data-settings={isMenu && isInSettings ? '' : undefined}
      onClickCapture={(event) => isChoiceByKey(event) || ignoreEarlyPress(event)}
      onPointerDown={({ target }) => {
        wasChosen.current = target instanceof Element && target.closest('.choice:has(:checked)') !== null;
      }}
      onKeyDown={isMenu ? onMenuKey : undefined}
      onClick={isMenu ? onMenuClick : undefined}
    >
      {isMenu ? <Menu chosen={chosen} standing={read?.standings.get(chosen.id)} other={other} progress={read?.progress} /> : null}
      <div className="start-main" inert={isLeaving}>
        <div className="screen-body">
          <h1 translate="no" style={{ '--length': text('app.name').length } as CSSProperties}>
            {text('app.name')}
          </h1>
          {/* Before the list, or the action would cover it on a small phone. */}
          {read?.failure ? <StorageProblem what="start.recordFailed" failure={read.failure} onRetry={retry} /> : null}
          <RunPicker
            rows={rowsOf(choices, chosen, lastSprint)}
            chosen={chosen}
            standings={read?.standings ?? new Map()}
            onChoose={choose}
            others={isMenu ? otherRows : []}
            // A real click, so an early press is ignored here too.
            onEnter={() => playButton.current?.click()}
          />
          <p className="prose start-report" role="status">
            <Texts texts={report} />
          </p>
        </div>
        <div className="screen-actions">
          <PlayButton ref={playButton} onPlay={onAction}>{text(isMenu && other !== null ? 'start.open' : 'start.play')}</PlayButton>
          {isMenu || onEvolution === undefined ? null : (
            <button type="button" className="to-start" onClick={onEvolution}>
              {text('evolution.title')}
            </button>
          )}
        </div>
      </div>
      <div ref={options} className="start-options" data-one-by-one inert={isLeaving} onFocusCapture={setInSettings}>
        {children}
        <button type="button" onClick={() => void onExport()}>
          {text('history.export')}
        </button>
        <button type="button" onClick={onImport}>
          {text('history.import')}
        </button>
        <input
          ref={file}
          type="file"
          hidden
          accept=".json,application/json"
          aria-label={text('history.import')}
          onChange={(event) => void onFile(event.currentTarget)}
        />
      </div>
      {isLeaving ? <div className="menu-cover" aria-hidden="true" /> : null}
    </main>
  );
}

interface MenuProps {
  chosen: Scenario;
  standing: Standing | undefined;
  other: OtherRow['id'] | null;
  progress: StandingsRead['progress'];
}

/** The water of the menu, its edge and the scene of the choice. */
function Menu({ chosen, standing, other, progress }: MenuProps) {
  const choice = other ?? chosen.id;
  // Another choice sends another ring.
  const splash = useMemo(() => ({ power: 0.5, choice }), [choice]);
  return (
    <>
      <Water hasCredits isOpen streak={2} splash={splash} />
      <WaterEdge />
      {other === null ? <MenuScene chosen={chosen} standing={standing} /> : null}
      {other === 'evolution' && progress !== undefined ? <EvolutionScene {...progress} /> : null}
    </>
  );
}

/** An arrow has already moved the focus when its click comes. Stopping it would leave the mark on another choice. */
function isChoiceByKey({ target, detail }: MouseEvent): boolean {
  return detail === 0 && target instanceof HTMLInputElement && target.type === 'radio';
}

/** It never rejects: what can be read shows, also when the rest cannot. */
async function readRecords(choices: readonly Scenario[]): Promise<StandingsRead> {
  const standings = new Map<string, Standing>();
  let failure: StorageFailure | null = null;
  await Promise.all(
    choices.filter((choice) => !isTraining(choice)).map(async (scenario) => {
      try {
        const record = await readRecordReached(scenario);
        standings.set(scenario.id, { kind: 'record', value: record?.total ?? null, rung: record?.rung });
      } catch (error) {
        failure = failureOf(error);
      }
    }),
  );
  return { standings, failure };
}

/** Never rejects: without it, the row goes without a level, and the Training says why. */
async function readLevels(choices: readonly Scenario[]): Promise<{ levels: Standings; progress: StandingsRead['progress'] }> {
  const levels = new Map<string, Standing>();
  let known: StandingsRead['progress'];
  for (const training of choices.filter(isTraining)) {
    try {
      const { hasStarted, progress } = await loadProgress(training);
      known = { training, progress, hasStarted };
      levels.set(training.id, { kind: 'level', value: hasStarted ? levelNumber(training, progress.level) : null });
    } catch {
      // Left out.
    }
  }
  return { levels, progress: known };
}

const isTraining = (scenario: Scenario): scenario is TrainingScenario => scenario.run === 'training';
