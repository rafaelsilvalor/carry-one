import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Scenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { readRecordTotal } from '../recordTotal';
import { Digits } from '../run/Digits';
import '../screens.css';
import { failureOf, storageProblem, type ScreenText } from '../screenText';
import { Texts } from '../Texts';
import { downloadFile } from './downloadFile';
import { exportHistory, importHistory } from './history';

type RecordRead = { total: number | null } | { failure: StorageFailure };

interface Props {
  scenario: Scenario;
  onPlay(): void;
  /** The preferences: language, sound. */
  children: ReactNode;
}

export function StartScreen({ scenario, onPlay, children }: Props) {
  const { text, pick } = useI18n();
  const [record, setRecord] = useState<RecordRead | null>(null);
  /** Another number reads the record again. */
  const [reading, setReading] = useState(0);
  const [report, setReport] = useState<ScreenText[]>([]);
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

  const onFile = async (input: HTMLInputElement) => {
    const [chosen] = input.files ?? [];
    if (chosen === undefined) return;
    setReport(await importHistory(chosen));
    // The same file, once corrected, can be chosen again.
    input.value = '';
    setReading((count) => count + 1);
  };

  const retry = () => {
    setRecord(null);
    setReading((count) => count + 1);
    // The button that was pressed goes away, and would leave the keyboard nowhere.
    playButton.current?.focus({ preventScroll: true });
  };

  return (
    <main className="screen start">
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
        <button type="button" onClick={async () => setReport(await exportHistory(downloadFile))}>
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
