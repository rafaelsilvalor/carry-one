import { useEffect, useRef, useState } from 'react';
import type { EndedPlacement } from '../../core/engine/placement';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { Digits } from '../run/Digits';
import '../screens.css';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useSpeaking } from '../useSpeaking';
import type { TrainingKept } from './keepTraining';
import './placement.css';
import { summaryOf, type PlacementSummary } from './placementView';

interface Props {
  run: EndedPlacement;
  keeping: Promise<TrainingKept>;
  /** Once what was measured is kept, or the person has seen that it was not. */
  onContinue(): void;
}

export function PlacementEnd({ run, keeping: firstKeeping, onContinue }: Props) {
  const { text } = useI18n();
  const [keeping, setKeeping] = useState(firstKeeping);
  const [kept, setKept] = useState<TrainingKept | null>(null);
  const [mayLose, setMayLose] = useState(false);
  const isSpeaking = useSpeaking();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const continueButton = useRef<HTMLButtonElement>(null);
  const { level, why, times, timesHelp } = summaryOf(run);

  useEffect(() => {
    let isCurrent = true;
    void keeping.then(async (next) => {
      if (isCurrent) setKept(next);
      const isAtRisk = await next.mayLose;
      if (isCurrent) setMayLose(isAtRisk);
    });
    return () => {
      isCurrent = false;
    };
  }, [keeping]);

  const retry = (failed: TrainingKept) => {
    setKept(null);
    setKeeping(failed.retry());
    // The button that was pressed goes away, and would leave the keyboard nowhere.
    continueButton.current?.focus({ preventScroll: true });
  };

  /** A failure that comes after the press is shown first, and the next press goes on. */
  const goOn = async () => {
    const seen = kept;
    const next = await keeping;
    if (next.failure === null || next === seen) onContinue();
  };

  return (
    <main className="screen placement placement-end" onClickCapture={ignoreEarlyPress}>
      <div className="screen-body">
        <div>
          <h1>
            {text('placement.startsAt')} <strong>{text(level)}</strong>
          </h1>
          <p className="prose">
            <Texts texts={[why]} />
          </p>
        </div>
        {kept !== null && kept.failure !== null ? (
          <StorageProblem what="placement.saveFailed" failure={kept.failure} onRetry={() => retry(kept)} />
        ) : null}
        {times.length > 0 ? <Times times={times} help={timesHelp} /> : null}
        {/* Last, because it comes later and would push the rest. */}
        {mayLose ? <p className="prose placement-notice">{text('storage.mayLose')}</p> : null}
      </div>
      <div className="screen-actions">
        <PlayButton ref={continueButton} onPlay={() => void goOn()}>
          {text('placement.continue')}
        </PlayButton>
      </div>
      {/* The focus goes to the button, so this says what the eyes get first. */}
      <p className="sr-only" role="status">
        {isSpeaking ? (
          <>
            {text('placement.startsAt')} {text(level)}. <Texts texts={[why]} />
          </>
        ) : null}
      </p>
    </main>
  );
}

function Times({ times, help }: { times: PlacementSummary['times']; help: PlacementSummary['timesHelp'] }) {
  const { text } = useI18n();
  return (
    <section>
      <h2>{text('placement.timesTitle')}</h2>
      <p className="prose">
        <Texts texts={help} />
      </p>
      <dl className="placement-times">
        {times.map(({ name, seconds }) => (
          <div key={name}>
            <dt>{text(name)}</dt>
            <dd>
              <Digits>{text('result.seconds', { seconds })}</Digits>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
