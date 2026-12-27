import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type { Climb, EndedClimb } from '../../core/engine/climb';
import { describePrompt, type Question as QuestionData } from '../../core/engine/question';
import type { ClimbScenario } from '../../core/scenario/loadScenario';
import { useI18n, type I18n } from '../i18n/useI18n';
import { SoundToggle } from '../sound/SoundToggle';
import { useSound } from '../sound/useSound';
import { Digits } from './Digits';
import { Keypad, type Key } from './Keypad';
import { LeaveDialog } from './LeaveDialog';
import './run.css';
import {
  answerCells,
  holdMs,
  isPartyStreak,
  mistakesLeft,
  startView,
  updateView,
  wrongColumns,
  type Moment,
  type RunView,
} from './runView';

type Feedback = RunView & { phase: 'feedback' };

interface Props {
  scenario: ClimbScenario;
  /** Give the screen a `key` with the seed: another seed is another run. */
  seed: string;
  /**
   * As soon as the run ends, still under the last feedback, so closing the page there loses nothing.
   * React can repeat it with the same run.
   */
  onFinish(run: EndedClimb): void;
  /** Once, after the last feedback or on leaving. */
  onEnd(run: EndedClimb): void;
}

export function RunScreen({ scenario, seed, onFinish, onEnd }: Props) {
  const i18n = useI18n();
  const { text } = i18n;
  const { play } = useSound();
  const [view, dispatch] = useReducer(updateView, { scenario, seed }, startView);
  const leaving = useRef<HTMLDialogElement>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  const askToLeave = useCallback(() => {
    leaving.current?.showModal();
    // The focus on the first button may have scrolled past the question of the dialog.
    leaving.current?.scrollTo(0, 0);
    setIsLeaving(true);
  }, []);

  const feedback = view.phase === 'feedback' ? view : null;
  const asked = view.phase === 'question' ? view.run.question : null;
  const ended = view.phase === 'ended' ? view.run : null;

  // The first frame draws the question, and the second says that it is on the screen. A hidden tab
  // has no frames, so a question that arrives there only starts to count when the person comes back.
  useEffect(() => {
    if (asked === null) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => dispatch({ type: 'shown', at: performance.now() }));
    });
    return () => cancelAnimationFrame(frame);
  }, [asked]);

  // A streak shouts like a new rung, so it also sounds like one.
  const playMoment = useEffectEvent((moment: Moment) => play(moment === 'streak' ? 'rung' : moment));
  useEffect(() => {
    if (feedback === null) return;
    playMoment(feedback.moment);
    const timer = setTimeout(() => dispatch({ type: 'feedbackOver' }), holdMs[feedback.moment]);
    return () => clearTimeout(timer);
  }, [feedback]);

  const finished = view.run.state === 'ended' ? view.run : null;
  const tellFinish = useEffectEvent(onFinish);
  useEffect(() => {
    if (finished !== null) tellFinish(finished);
  }, [finished]);

  // Before the paint, so the run never leaves an empty screen behind.
  const tellEnd = useEffectEvent(onEnd);
  useLayoutEffect(() => {
    if (ended !== null) tellEnd(ended);
  }, [ended]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const isDigit = /^[0-9]$/.test(event.key);
      if (!isDigit && !['Enter', 'Escape', 'Backspace'].includes(event.key)) return;
      // A key held down is one press. Only erasing repeats.
      if (event.repeat && event.key !== 'Backspace') return event.preventDefault();
      if (leaving.current?.open) return;

      const at = performance.now();
      const focused = event.target instanceof HTMLButtonElement ? event.target : null;
      if (event.key === 'Escape') askToLeave();
      else if (event.key === 'Backspace') dispatch({ type: 'erase' });
      else if (isDigit) {
        // Whoever types on the keyboard will press Enter to answer, not to press a focused button.
        focused?.blur();
        dispatch({ type: 'digit', digit: event.key, at });
      } else if (focused) return;
      else dispatch({ type: 'confirm', at, source: 'physical_keyboard' });
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [askToLeave]);

  const onPress = useCallback((key: Key) => {
    const at = performance.now();
    if (key === 'erase') dispatch({ type: 'erase' });
    else if (key === 'confirm') dispatch({ type: 'confirm', at, source: 'on_screen_keypad' });
    else dispatch({ type: 'digit', digit: key, at });
  }, []);

  if (view.phase === 'ended') return null;
  const question = view.phase === 'question' ? view.run.question : view.given.question;
  const typed = view.phase === 'question' ? view.typed : view.given.attempt.typed;

  return (
    <main
      className="run"
      data-moment={feedback?.moment}
      // Keeps the focus off a pressed key, or the next Enter would press it again.
      onMouseDown={(event) => event.preventDefault()}
    >
      <h1 className="sr-only">{text('app.name')}</h1>
      <Corner run={view.run} />
      <SoundToggle className="run-sound" compact />
      <button
        type="button"
        className="run-leave"
        aria-label={text('run.leave')}
        onClick={askToLeave}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>
      <div className="run-stage">
        <Question question={question} />
        <AnswerLine typed={typed} feedback={feedback} />
        <Note feedback={feedback} />
      </div>
      <Keypad onPress={onPress} />
      {feedback?.moment === 'rung' || feedback?.moment === 'streak' ? <Shout feedback={feedback} onSkip={() => onPress('confirm')} /> : null}
      <LeaveDialog
        ref={leaving}
        onLeave={() => dispatch({ type: 'leave' })}
        onClose={() => setIsLeaving(false)}
      />
      <p className="sr-only" role="status">
        {/* Nobody hears what changes under the dialog, so it is said when the dialog closes. */}
        {isLeaving ? '' : announcement(i18n, view)}
      </p>
      {/* Apart from the question, which would be said again with each digit. */}
      <p className="sr-only" aria-live="polite">
        {view.phase === 'question' ? view.typed : ''}
      </p>
    </main>
  );
}

const Question = memo(function Question({ question }: { question: QuestionData }) {
  const { message } = useI18n();
  return (
    <p className="run-question" data-kind={question.prompt.kind}>
      <Digits>{message(describePrompt(question.prompt))}</Digits>
    </p>
  );
});

/** The run only changes with an answer, so typing draws nothing here. */
const Corner = memo(function Corner({ run }: { run: Climb }) {
  const { number, text } = useI18n();
  return (
    <div className="run-corner">
      <p className="run-streak">
        {text('run.streak')} <Digits>{number(run.streak)}</Digits>
      </p>
      <p className="run-mistakes">
        {text('run.mistakesLeft')} <Digits>{number(mistakesLeft(run))}</Digits>
      </p>
      <p className="run-points">
        {text('run.points')} <Digits>{number(run.points)}</Digits>
      </p>
    </div>
  );
});

function AnswerLine({ typed, feedback }: { typed: string; feedback: Feedback | null }) {
  const { text } = useI18n();
  const isMiss = feedback?.moment === 'miss';
  const columns = isMiss
    ? wrongColumns(typed, feedback.given.question.answerSpec.value)
    : [...typed].map((digit) => ({ digit, isWrong: false }));
  const answer = columns.map(({ digit }) => digit).join('');
  return (
    <p className="run-answer" role="img" aria-label={`${text(isMiss ? 'run.rightAnswer' : 'run.answer')} ${answer}`}>
      {Array.from({ length: answerCells }, (_, i) => (
        <i key={i} className={columns[i]?.isWrong ? 'run-wrong' : undefined}>
          {columns[i]?.digit}
        </i>
      ))}
    </p>
  );
}

/** Its line is always there, so nothing moves when it fills. */
function Note({ feedback }: { feedback: Feedback | null }) {
  const { text } = useI18n();
  return (
    <p className="run-note">
      {feedback === null ? null : feedback.moment === 'miss' ? (
        <>
          {text('run.typed')} <Digits>{feedback.given.attempt.typed}</Digits>
        </>
      ) : (
        <Digits>{text('run.gain', { points: feedback.given.points })}</Digits>
      )}
    </p>
  );
}

/** The whole screen in one color, only for a new rung or for the streak. */
function Shout({ feedback, onSkip }: { feedback: Feedback; onSkip(): void }) {
  const { text } = useI18n();
  const [first = '', ...others] = headlines(text, feedback);
  return (
    // On the click and not on the way down, or the same tap would press what is under it.
    <div className="run-shout" aria-hidden="true" onClick={onSkip}>
      <strong style={{ '--length': first.length } as CSSProperties}>{first}</strong>
      {others.map((headline) => (
        <p key={headline}>{headline}</p>
      ))}
      <p>
        <Digits>{text('run.gain', { points: feedback.given.points })}</Digits>
      </p>
    </div>
  );
}

function headlines(text: I18n['text'], { run, moment }: Feedback): string[] {
  return [
    ...(moment === 'rung' ? [text('run.rungUp', { rung: run.rung })] : []),
    ...(isPartyStreak(run) ? [text('run.inARow', { streak: run.streak })] : []),
  ];
}

/** What a screen reader says: the question once it is on the screen, and how the answer went. */
function announcement({ text, message }: I18n, view: Exclude<RunView, { phase: 'ended' }>): string {
  if (view.phase === 'question') {
    return view.shownAt === null ? '' : message(describePrompt(view.run.question.prompt));
  }
  const { question, points } = view.given;
  if (view.moment === 'miss') return text('run.saidMiss', { answer: question.answerSpec.value });
  return [text('run.saidHit', { points }), ...headlines(text, view)].join('. ');
}
