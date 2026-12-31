import { useRef, useState, type CSSProperties } from 'react';
import type { EndedTraining } from '../../core/engine/training';
import type { TargetTimeOffer } from '../../core/engine/trainingProgress';
import { calendarDay } from '../../storage/calendarDay';
import type { KnownProgress } from '../../storage/training';
import { useI18n } from '../i18n/useI18n';
import { PlayButton } from '../PlayButton';
import { Digits } from '../run/Digits';
import '../screens.css';
import { StorageProblem } from '../StorageProblem';
import { Texts } from '../Texts';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useSpeaking } from '../useSpeaking';
import { Water, WaterEdge } from '../water/Water';
import { DamagedEntries } from './DamagedEntries';
import { keepOffer, type TrainingKept } from './keepTraining';
import './training.css';
import {
  factsOf,
  secondsOf,
  summaryOfTraining,
  targetSeconds,
  type LevelNews,
  type ReviewNews,
  type Step,
  type TrainingSummary,
} from './trainingView';
import { useKept } from './useKept';

interface Props {
  run: EndedTraining;
  keeping: Promise<TrainingKept>;
  onAgain(): void;
  onStart(): void;
}

/** What the person did with the offer, and the time that holds since then. */
interface Choice {
  key: 'training.offerAccepted' | 'training.offerRefused';
  seconds: number;
}

export function TrainingEnd({ run, keeping, onAgain, onStart }: Props) {
  const { text } = useI18n();
  const { held, mayLose, retry, keepMore, isSettled } = useKept(run.scenario, keeping);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [day] = useState(() => calendarDay(new Date()));
  const isSpeaking = useSpeaking();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  const againButton = useRef<HTMLButtonElement>(null);
  const isClosing = useRef(false);
  const known = held?.known ?? null;
  const summary = known && summaryOfTraining(run, known.progress, day);

  /** The button that was pressed goes away, and would leave the keyboard nowhere. */
  const keepFocus = () => againButton.current?.focus({ preventScroll: true });

  const answerOffer = (next: Choice, taken: TargetTimeOffer | null) => {
    if (choice !== null) return;
    setChoice(next);
    if (taken !== null) keepMore(keepOffer(run, taken));
    keepFocus();
  };

  /** Two presses in a row close it once. */
  const closeWith = async (close: () => void) => {
    if (isClosing.current) return;
    isClosing.current = true;
    if (await isSettled()) close();
    else isClosing.current = false;
  };

  return (
    <main className="screen training-end" onClickCapture={ignoreEarlyPress}>
      <Water hasCredits />
      <WaterEdge />
      <div className="screen-body">
        <section className="training-now">
          {summary === null ? (
            <h1>{text(held === null ? 'training.saving' : 'training.over')}</h1>
          ) : (
            <h1 className="training-level">
              <Texts texts={[summary.title]} /> <strong>{text(summary.name)}</strong>
            </h1>
          )}
          {summary !== null && summary.path.length > 0 ? <Stairs path={summary.path} /> : null}
          <p className="prose training-facts">
            <Texts texts={factsOf(run)} />
          </p>
        </section>
        <div className="training-news">
          {held !== null && held.failure !== null ? (
            <StorageProblem
              what={held.failure.of === 'save' ? 'training.saveFailed' : 'training.readFailed'}
              failure={held.failure.reason}
              onRetry={() => {
                retry();
                keepFocus();
              }}
            />
          ) : null}
          {summary !== null && known !== null ? (
            <News
              run={run}
              summary={summary}
              known={known}
              choice={choice}
              onAnswerOffer={answerOffer}
            />
          ) : null}
          {/* Last, because it comes later and would push the rest. */}
          {mayLose ? <p className="prose training-notice">{text('storage.mayLose')}</p> : null}
        </div>
      </div>
      <div className="screen-actions">
        <PlayButton ref={againButton} onPlay={() => void closeWith(onAgain)}>
          {text('training.again')}
        </PlayButton>
        <button type="button" className="to-start" data-back onClick={() => void closeWith(onStart)}>
          {text('result.toStart')}
        </button>
      </div>
      {/* The focus goes to the button, so this says what the eyes get first. */}
      <p className="sr-only" role="status">
        {!isSpeaking || summary === null ? null : choice !== null ? (
          text(choice.key, { seconds: choice.seconds })
        ) : (
          <Said summary={summary} />
        )}
      </p>
    </main>
  );
}

/** One step for each level of the run, as high as it is in the track. */
function Stairs({ path }: { path: readonly Step[] }) {
  const { text, number } = useI18n();
  const lowest = Math.min(...path.map(({ level }) => level));
  const words = { start: 'training.startsAt', up: 'training.steppedUp', down: 'training.steppedDown' } as const;
  return (
    <ol className="stairs" aria-label={text('training.path')} style={{ '--steps': path.length } as CSSProperties}>
      {path.map(({ level, way }, i) => (
        <li key={i} data-way={way} style={{ '--height': level - lowest } as CSSProperties}>
          <span className="sr-only">{text(words[way], { level })}</span>
          <span aria-hidden="true">{number(level)}</span>
        </li>
      ))}
    </ol>
  );
}

interface NewsProps {
  run: EndedTraining;
  summary: TrainingSummary;
  known: KnownProgress;
  choice: Choice | null;
  onAnswerOffer(choice: Choice, taken: TargetTimeOffer | null): void;
}

function News({ run, summary, known, choice, onAnswerOffer }: NewsProps) {
  const { text } = useI18n();
  const { ups, downs, still, reviews, otherReviews, offer } = summary;
  return (
    <>
      <Levels way="up" levels={ups} />
      <Levels way="down" levels={downs} />
      {still === null ? null : (
        <section>
          <h2>
            <Texts texts={[still.title]} />
          </h2>
          {still.texts.length > 0 ? (
            <p className="prose">
              <Texts texts={still.texts} />
            </p>
          ) : null}
        </section>
      )}
      {choice !== null ? (
        <section className="offer">
          <h2>{text(choice.key, { seconds: choice.seconds })}</h2>
        </section>
      ) : offer !== null ? (
        <Offer
          offer={offer}
          seconds={targetSeconds(run.scenario, known.progress, offer.level)}
          percent={Math.round(run.scenario.mastery.mastered.targetTimeCut * 100)}
          onAnswer={onAnswerOffer}
        />
      ) : null}
      {reviews.length > 0 || otherReviews > 0 ? (
        <section>
          <h2>{text('training.reviews')}</h2>
          {reviews.length > 0 ? (
            <ul className="reviews">
              {reviews.map((review) => (
                <Review key={review.name} {...review} />
              ))}
            </ul>
          ) : null}
          {otherReviews > 0 ? <p className="prose training-notice">{text('training.otherReviews', { count: otherReviews })}</p> : null}
        </section>
      ) : null}
      <DamagedEntries count={known.unreadable} />
    </>
  );
}

function Levels({ way, levels }: { way: 'up' | 'down'; levels: readonly LevelNews[] }) {
  const { text } = useI18n();
  if (levels.length === 0) return null;
  return (
    <section data-way={way}>
      <h2>{text(`training.${way}`)}</h2>
      <ul>
        {levels.map(({ name, text: why }) => (
          <li key={name}>
            <strong>{text(name)}</strong>
            <p className="prose">
              <Texts texts={[why]} />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Review({ name, when, why, example }: ReviewNews) {
  const { text, message } = useI18n();
  return (
    <li>
      <strong>{text(name)}</strong>
      <em>
        <Texts texts={[when]} />
      </em>
      <p className="prose">
        {example === null ? null : (
          <>
            {text('result.weakExample')} <Digits>{message(example)}</Digits>,{' '}
          </>
        )}
        <Texts texts={[why]} />
      </p>
    </li>
  );
}

interface OfferProps {
  offer: TargetTimeOffer;
  /** The time that holds now. */
  seconds: number;
  percent: number;
  onAnswer: NewsProps['onAnswerOffer'];
}

function Offer({ offer, seconds, percent, onAnswer }: OfferProps) {
  const { text } = useI18n();
  const shorter = secondsOf(offer.targetTime);
  return (
    <section className="offer">
      <h2>{text('training.offerTitle', { seconds: shorter })}</h2>
      <p className="prose">
        {text('training.offerWhy', { seconds, percent })} {text('training.offerPermanent')}
      </p>
      <div>
        <button type="button" className="offer-take" onClick={() => onAnswer({ key: 'training.offerAccepted', seconds: shorter }, offer)}>
          {text('training.offerTake', { seconds: shorter })}
        </button>
        <button type="button" onClick={() => onAnswer({ key: 'training.offerRefused', seconds }, null)}>
          {text('training.offerStay', { seconds })}
        </button>
      </div>
    </section>
  );
}

/** The level, how the run went and what moved, without the details that the person can read after. */
function Said({ summary: { title, name, facts, ups, downs, still } }: { summary: TrainingSummary }) {
  const { text } = useI18n();
  const list = (key: 'training.up' | 'training.down', levels: readonly LevelNews[]) =>
    levels.length === 0 ? '' : ` ${text(key)}: ${levels.map((level) => text(level.name)).join(', ')}.`;
  return (
    <>
      <Texts texts={[title]} />: {text(name)}. <Texts texts={facts} />
      {list('training.up', ups)}
      {list('training.down', downs)}
      {still === null ? '' : ` ${text(still.title.key)}.`}
    </>
  );
}
