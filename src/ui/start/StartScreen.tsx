import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import type { ClimbScenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { readRecordTotal } from '../recordTotal';
import { saveEarlier } from '../result/unsaved';
import '../screens.css';
import { failureOf, type ScreenText } from '../screenText';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { loadProgress } from '../training/keepTraining';
import { levelNumber } from '../training/trainingView';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { downloadFile } from './downloadFile';
import type { PlayableScenario } from './climbs';
import { exportHistory, importHistory } from './history';
import { RunPicker, type Standing, type Standings } from './RunPicker';

interface StandingsRead {
  standings: Standings;
  /** Of the records. The Training says its own when the person goes there. */
  failure: StorageFailure | null;
}

/** The words of the wait are painted before a large file holds the page, and heard between two equal reports. */
const waitingMs = 200;

interface Props {
  choices: readonly PlayableScenario[];
  chosen: PlayableScenario;
  onChoose(choice: PlayableScenario): void;
  /** From another screen, whose last press may still be coming. */
  isReturning: boolean;
  onPlay(): void;
  /** The preferences: language, theme, sound. */
  children: ReactNode;
}

export function StartScreen({ choices, chosen, onChoose, isReturning, onPlay, children }: Props) {
  const { text } = useI18n();
  const [read, setRead] = useState<StandingsRead | null>(null);
  /** Another number reads them again. */
  const [reading, setReading] = useState(0);
  const [report, setReport] = useState<ScreenText[]>([]);
  const ignoreEarlyPress = useEarlyPressGuard(isReturning);
  const playButton = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isCurrent = true;
    const readAll = async () => {
      // First, or a run that could not be saved would be missing from the record.
      await saveEarlier();
      const { standings, failure } = await readRecords(choices);
      if (!isCurrent) return;
      setRead((before) => ({ standings: new Map([...(before?.standings ?? []), ...standings]), failure }));
      // After the records are on the screen: it goes through every run, and takes longer with the years.
      const levels = await readLevels(choices);
      if (isCurrent) setRead((now) => now && { ...now, standings: new Map([...now.standings, ...levels]) });
    };
    void readAll();
    return () => {
      isCurrent = false;
    };
  }, [choices, reading]);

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

  return (
    <main className="screen start" onClickCapture={(event) => isChoiceByKey(event) || ignoreEarlyPress(event)}>
      <div className="screen-body">
        <h1 translate="no" style={{ '--length': text('app.name').length } as CSSProperties}>
          {text('app.name')}
        </h1>
        {/* Before the list, or the action would cover it on a small phone. */}
        {read?.failure ? <StorageProblem what="start.recordFailed" failure={read.failure} onRetry={retry} /> : null}
        <RunPicker
          choices={choices}
          chosen={chosen}
          standings={read?.standings ?? new Map()}
          onChoose={onChoose}
          // A real click, so an early press is ignored here too.
          onEnter={() => playButton.current?.click()}
        />
        <p className="prose start-report" role="status">
          <Texts texts={report} />
        </p>
      </div>
      <div className="screen-actions">
        <PlayButton ref={playButton} onPlay={onPlay}>{text('start.play')}</PlayButton>
      </div>
      <div className="start-options">
        {children}
        <button type="button" onClick={() => void onExport()}>
          {text('history.export')}
        </button>
        <button type="button" onClick={() => file.current?.click()}>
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
    </main>
  );
}

/** An arrow has already moved the focus when its click comes. Stopping it would leave the mark on another choice. */
function isChoiceByKey({ target, detail }: MouseEvent): boolean {
  return detail === 0 && target instanceof HTMLInputElement && target.type === 'radio';
}

/** It never rejects: what can be read shows, also when the rest cannot. */
async function readRecords(choices: readonly PlayableScenario[]): Promise<StandingsRead> {
  const standings = new Map<string, Standing>();
  let failure: StorageFailure | null = null;
  await Promise.all(
    choices.filter(isClimb).map(async (climb) => {
      try {
        standings.set(climb.id, { kind: 'record', value: await readRecordTotal(climb) });
      } catch (error) {
        failure = failureOf(error);
      }
    }),
  );
  return { standings, failure };
}

/** Never rejects: without it, the row goes without a level, and the Training says why. */
async function readLevels(choices: readonly PlayableScenario[]): Promise<Standings> {
  const standings = new Map<string, Standing>();
  for (const training of choices.filter(isTraining)) {
    try {
      const { hasStarted, progress } = await loadProgress(training);
      standings.set(training.id, { kind: 'level', value: hasStarted ? levelNumber(training, progress.level) : null });
    } catch {
      // Left out.
    }
  }
  return standings;
}

const isClimb = (scenario: PlayableScenario): scenario is ClimbScenario => scenario.run === 'climb';
const isTraining = (scenario: PlayableScenario): scenario is TrainingScenario => scenario.run === 'training';
