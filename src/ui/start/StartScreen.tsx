import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ClimbScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import type { MessageKey } from '../i18n/translator';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { readRecordTotal } from '../recordTotal';
import { Digits } from '../run/Digits';
import '../screens.css';
import { failureOf, storageProblem, type ScreenText } from '../screenText';
import { Texts } from '../Texts';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { downloadFile } from './downloadFile';
import { exportHistory, importHistory } from './history';

type RecordRead = { total: number | null } | { failure: StorageFailure };

/** The words of the wait are painted before a large file holds the page, and heard between two equal reports. */
const waitingMs = 200;

interface Props {
  scenario: ClimbScenario;
  /** From another screen, whose last press may still be coming. */
  isReturning: boolean;
  onPlay(): void;
  /** The preferences: language, sound. */
  children: ReactNode;
}

export function StartScreen({ scenario, isReturning, onPlay, children }: Props) {
  const { text, pick } = useI18n();
  const [record, setRecord] = useState<RecordRead | null>(null);
  /** Another number reads the record again. */
  const [reading, setReading] = useState(0);
  const [report, setReport] = useState<ScreenText[]>([]);
  const ignoreEarlyPress = useEarlyPressGuard(isReturning);
  const playButton = useRef<HTMLButtonElement>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let isCurrent = true;
    readRecordTotal(scenario).then(
      (total) => isCurrent && setRecord({ total }),
      (error: unknown) => isCurrent && setRecord({ failure: failureOf(error) }),
    );
    return () => {
      isCurrent = false;
    };
  }, [scenario, reading]);

  const showWaiting = (key: MessageKey) => {
    setReport([{ key }]);
    return new Promise((resolve) => setTimeout(resolve, waitingMs));
  };

  const onFile = async (input: HTMLInputElement) => {
    const [chosen] = input.files ?? [];
    if (chosen === undefined) return;
    await showWaiting('history.importing');
    const { report: outcome, mayLose } = await importHistory(chosen);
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
    setRecord(null);
    setReading((count) => count + 1);
    // The button that was pressed goes away, and would leave the keyboard nowhere.
    playButton.current?.focus({ preventScroll: true });
  };

  return (
    <main className="screen start" onClickCapture={ignoreEarlyPress}>
      <div className="screen-body">
        <h1 translate="no" style={{ '--length': text('app.name').length } as CSSProperties}>
          {text('app.name')}
        </h1>
        <div className="start-scenario">
          <h2>{pick(scenario.name)}</h2>
          <p className="prose">{pick(scenario.description)}</p>
        </div>
        <RecordLine record={record} onRetry={retry} />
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

function RecordLine({ record, onRetry }: { record: RecordRead | null; onRetry(): void }) {
  const { text, number } = useI18n();
  // Its line is kept while the record is read, so nothing moves.
  if (record === null) return <p className="start-record" />;
  if ('failure' in record) {
    return (
      <div className="problem" role="alert">
        <p className="prose">
          <Texts texts={storageProblem('start.recordFailed', record.failure)} />
        </p>
        <button type="button" onClick={onRetry}>
          {text('storage.retry')}
        </button>
      </div>
    );
  }
  if (record.total === null) return <p className="start-record">{text('start.noRecord')}</p>;
  return (
    <p className="start-record">
      {text('start.record')}{' '}
      <strong>
        <Digits>{number(record.total)}</Digits>
      </strong>
    </p>
  );
}
