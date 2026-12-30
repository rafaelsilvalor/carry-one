import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { EndedClimb } from '../../core/engine/climb';
import type { EndedSprint } from '../../core/engine/sprint';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { Digits } from '../run/Digits';
import '../screens.css';
import { useSound } from '../sound/useSound';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useSpeaking } from '../useSpeaking';
import { Water, WaterEdge } from '../water/Water';
import type { Keeping, Kept } from './keepRun';
import { isSprint, missingForBonus, performanceOf, standingOf, type Performance, type Standing } from './resultView';

interface Props {
  run: EndedClimb | EndedSprint;
  /** From `keepRun`: `null` when there was nothing to save. */
  keeping: Keeping | null;
  onPlay(): void;
  onStart(): void;
}

export function ResultScreen({ run, keeping: firstKeeping, onPlay, onStart }: Props) {
  const { text, number } = useI18n();
  const { play } = useSound();
  const [keeping, setKeeping] = useState(firstKeeping);
  const [kept, setKept] = useState<Kept | null>(null);
  const [mayLose, setMayLose] = useState(false);
  const isSpeaking = useSpeaking();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const playButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (keeping === null) return;
    let isCurrent = true;
    void keeping.kept.then((next) => isCurrent && setKept(next));
    void keeping.mayLose.then((next) => isCurrent && setMayLose(next));
    return () => {
      isCurrent = false;
    };
  }, [keeping]);

  const { result } = run;
  const performed = performanceOf(run);
  const bonusFrom = missingForBonus(run);
  // A run left in the middle does not need the record to know that it sets none.
  const record = result.countsForRecord ? kept?.record : null;
  const standing = performed === null || record === undefined ? null : standingOf(result, record);
  const isNewRecord = standing?.isNewRecord ?? false;

  // The record is only known after the first effects, so StrictMode does not play it twice.
  useEffect(() => {
    if (isNewRecord) play('record');
  }, [isNewRecord, play]);

  const retry = (failed: Keeping) => {
    // The record stays, or a new one would be celebrated again.
    setKept((before) => before && { ...before, failure: null });
    setKeeping(failed.retry());
    // The button that was pressed goes away, and would leave the keyboard nowhere.
    playButton.current?.focus({ preventScroll: true });
  };

  return (
    <main className="screen result" data-new-record={isNewRecord || undefined} onClickCapture={ignoreEarlyPress}>
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        <div className="result-score">
          <h1>{text(`result.${result.outcome}`)}</h1>
          {performed === null ? (
            <p className="prose">{text('result.noAnswers')}</p>
          ) : (
            <>
              <Sum points={result.points} bonus={result.bonus} total={result.total} />
              <RecordLine standing={standing} />
            </>
          )}
        </div>
        <div className="result-details">
          {performed === null ? null : <Details run={run} performed={performed} />}
          {performed !== null && bonusFrom !== null ? (
            <p className="prose result-notice">{text('result.fewForBonus', { answers: bonusFrom })}</p>
          ) : null}
          {kept !== null && kept.failure !== null && keeping !== null ? (
            <StorageProblem what="result.saveFailed" failure={kept.failure} onRetry={() => retry(keeping)} />
          ) : null}
          {mayLose ? <p className="prose result-notice">{text('storage.mayLose')}</p> : null}
        </div>
      </div>
      <div className="screen-actions">
        <PlayButton ref={playButton} onPlay={onPlay}>{text('result.again')}</PlayButton>
        <button type="button" className="to-start" onClick={onStart}>
          {text('result.toStart')}
        </button>
      </div>
      {/* The focus goes to the button, so this says what the eyes get first. */}
      <p className="sr-only" role="status">
        {!isSpeaking ? null : performed === null ? (
          text('result.noAnswers')
        ) : standing !== null ? (
          <>
            {text('result.total')} {number(result.total)}. <Texts texts={standing.texts} />
          </>
        ) : null}
      </p>
    </main>
  );
}

/** Written as a sum on paper: the parts, the line and what they add up to. */
function Sum({ points, bonus, total }: { points: number; bonus: number; total: number }) {
  const { text, number } = useI18n();
  const written = number(total);
  return (
    <dl className="sum">
      <div>
        <dt>{text('result.points')}</dt>
        <dd>
          <Digits>{number(points)}</Digits>
        </dd>
      </div>
      <div>
        <dt>{text('result.bonus')}</dt>
        <dd>
          <Digits>{text('run.gain', { points: bonus })}</Digits>
        </dd>
      </div>
      <div className="sum-total" style={{ '--length': Math.max(written.length, 3) } as CSSProperties}>
        <dt className="sr-only">{text('result.total')}</dt>
        <dd>
          <Digits>{written}</Digits>
        </dd>
      </div>
    </dl>
  );
}

/** Its line is kept until the record is known, so nothing moves. */
function RecordLine({ standing }: { standing: Standing | null }) {
  const { text } = useI18n();
  const [first, ...others] = standing?.texts ?? [];
  return (
    <p className="result-record">
      {first ? <strong>{text(first.key, first.values)}</strong> : null} <Texts texts={others} />
    </p>
  );
}

function Details({ run, performed }: { run: EndedClimb | EndedSprint; performed: Performance }) {
  const { text, number, message, pick } = useI18n();
  const { result } = run;
  const { percent, seconds, weakPoint } = performed;
  const facts = [
    [text('result.accuracy'), text('result.percent', { percent })],
    [text('result.typicalTime'), text('result.seconds', { seconds })],
    [text('result.bestStreak'), number(result.bestStreak)],
  ] as const;
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            <Digits>{value}</Digits>
          </dd>
        </div>
      ))}
      {/* The name of the run goes in this line: one more line would push the weak point behind the action on a phone. */}
      <div>
        {isSprint(run) ? (
          <>
            <dt>{text('result.hits')}</dt>
            <dd>
              <Digits>{text('result.hitsOf', { hits: result.hits, answers: result.hits + result.mistakes })}</Digits>
            </dd>
            <dd className="climb-played">{text('sprint.title')} {pick(run.scenario.name)}</dd>
          </>
        ) : (
          <>
            <dt>{text('result.rung')}</dt>
            <dd>
              <Digits>{text('result.rungOf', { rung: run.result.rung, rungs: run.scenario.rungs.length })}</Digits>
            </dd>
            <dd className="climb-played">{pick(run.scenario.name)}</dd>
          </>
        )}
      </div>
      <div className="weak-point">
        <dt>{text('result.weakPoint')}</dt>
        <dd>{text(weakPoint.name)}</dd>
        <dd className="weak-example">
          {text('result.weakExample')} <Digits>{message(weakPoint.example)}</Digits>
        </dd>
      </div>
    </dl>
  );
}
