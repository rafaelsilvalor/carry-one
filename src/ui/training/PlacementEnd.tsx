import { useRef } from 'react';
import type { EndedPlacement } from '../../core/engine/placement';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { Digits } from '../run/Digits';
import '../screens.css';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useSpeaking } from '../useSpeaking';
import { Water, WaterEdge } from '../water/Water';
import type { TrainingKept } from './keepTraining';
import './placement.css';
import { summaryOf, type PlacementSummary } from './placementView';
import { useKept } from './useKept';

interface Props {
  run: EndedPlacement;
  keeping: Promise<TrainingKept>;
  /** Once what was measured is kept, or the person has seen that it was not. */
  onContinue(): void;
}

export function PlacementEnd({ run, keeping, onContinue }: Props) {
  const { text } = useI18n();
  const { held, mayLose, retry, isSettled } = useKept(run.scenario, keeping);
  const isSpeaking = useSpeaking();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const continueButton = useRef<HTMLButtonElement>(null);
  const summary = held?.known ? summaryOf(run, held.known.progress) : null;

  return (
    <main className="screen placement placement-end" onClickCapture={ignoreEarlyPress}>
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        <div>
          {summary === null ? (
            <h1>{text(held === null ? 'placement.saving' : 'placement.over')}</h1>
          ) : (
            <>
              <h1>
                {text(summary.title)} <strong>{text(summary.level)}</strong>
              </h1>
              <p className="prose">
                <Texts texts={[summary.why]} />
              </p>
            </>
          )}
        </div>
        {held !== null && held.failure !== null ? (
          <StorageProblem
            what={held.failure.of === 'save' ? 'placement.saveFailed' : 'training.readFailed'}
            failure={held.failure.reason}
            onRetry={() => {
              retry();
              // The button that was pressed goes away, and would leave the keyboard nowhere.
              continueButton.current?.focus({ preventScroll: true });
            }}
          />
        ) : null}
        {summary !== null && summary.times.length > 0 ? <Times times={summary.times} help={summary.timesHelp} /> : null}
        {/* Last, because it comes later and would push the rest. */}
        {mayLose ? <p className="prose placement-notice">{text('storage.mayLose')}</p> : null}
      </div>
      <div className="screen-actions">
        <PlayButton ref={continueButton} isBack onPlay={() => void isSettled().then((isDone) => isDone && onContinue())}>
          {text('placement.continue')}
        </PlayButton>
      </div>
      {/* The focus goes to the button, so this says what the eyes get first. */}
      <p className="sr-only" role="status">
        {!isSpeaking ? null : summary === null ? (
          text(held === null ? 'placement.saving' : 'placement.over')
        ) : (
          <>
            {text(summary.title)} {text(summary.level)}. <Texts texts={[summary.why]} />
          </>
        )}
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
