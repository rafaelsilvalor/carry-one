import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { describePrompt, type Question as QuestionData } from '../../core/engine/question';
import type { Tool } from '../../core/engine/tools';
import type { InputSource } from '../../core/telemetry/attempt';
import { useI18n, type I18n } from '../i18n/useI18n';
import { usePadInUse } from '../navigation/padInUse';
import { MusicToggle } from '../music/MusicToggle';
import { SoundToggle } from '../sound/SoundToggle';
import { useSound } from '../sound/useSound';
import { ignorePressMs } from '../useEarlyPressGuard';
import { useMedia } from '../useMedia';
import { Water, WaterEdge } from '../water/Water';
import { Digits } from './Digits';
import { shownNumbers, type Keeping } from './keeping';
import { Keypad, type Key } from './Keypad';
import { PadKeys } from './PadKeys';
import { usePadGuide } from '../navigation/padWay';
import { LeaveDialog, type LeaveTexts } from './LeaveDialog';
import { OptionsDialog } from './OptionsDialog';
import { ToolSketch } from './ToolSketch';
import './run.css';
import './bands.css';
import {
  answerCells,
  holdMs,
  skipAfterMs,
  updateView,
  wrongColumns,
  type AnyRun,
  type Ended,
  type Feedback,
  type Moment,
  type RunView,
} from './runView';
import { roomForTools, toolKeys } from './tools';
import { toolName } from './toolText';
import { useHeldEnter } from './useHeldEnter';
import { useRunClock } from './useRunClock';

/** What the feedback says about a right answer. */
export interface Praise {
  /** Under the answer. */
  note: string;
  /** Instead of the note, by a screen reader. */
  said: string;
  /** As fast as counts. Its look says so, and no text explains it. */
  isGreat?: boolean;
  /** Over the whole screen, when the moment is a new rung or a streak. */
  headlines: readonly string[];
}

export interface MistakeHelpSlot<Run extends AnyRun> {
  feedback: Feedback<Run>;
  /** True under the dialog to leave, which leaves the focus nowhere when it closes. */
  isPaused: boolean;
  /** Ignored when it comes from the press that answered, or from an Enter that is still held down. */
  onContinue(): void;
}

interface Props<Run extends AnyRun> {
  /** Only the first one counts. Give the screen a `key` with the seed: another seed is another run. */
  start(): RunView<Run>;
  leaveTexts: LeaveTexts;
  /** The quiet lines beside the buttons. While a question is on the screen, only a clock may change, in its own place. */
  corner(view: Exclude<RunView<Run>, { phase: 'ended' }>, readElapsed: () => number): ReactNode;
  /** In milliseconds, for a run that ends with time. Then nothing stops the clock, not even a hidden page. */
  durationMs?: number;
  /**
   * Whether the menu over the run stops its time and hides the question. Without it, the time goes on and the menu
   * says so: what is measured never stops (docs/adr/0040).
   */
  canPause?: boolean;
  praise(i18n: I18n, feedback: Feedback<Run>): Praise;
  /**
   * What comes in the place of the keys after a mistake. With it, the mistake waits for `onContinue`
   * and not for a time, and any feedback waits while the person decides whether to leave: the next
   * question never starts to count under something that is being read. While it is open, every key
   * except Escape is its own, wherever the focus is.
   */
  mistakeHelp?: ComponentType<MistakeHelpSlot<Run>>;
  /**
   * After each answer, still under its feedback, and on leaving, so closing the page loses nothing.
   * React can repeat it with the same run.
   */
  onAnswer(run: Run): void;
  /** Once, after the last feedback or on leaving. */
  onEnd(run: Ended<Run>): void;
}

/** A run of any kind: the question, the keys and the feedback. Each kind brings the rest. */
export function RunScreen<Run extends AnyRun>({
  start,
  leaveTexts,
  corner,
  durationMs,
  canPause = false,
  praise,
  mistakeHelp: MistakeHelp,
  onAnswer,
  onEnd,
}: Props<Run>) {
  const i18n = useI18n();
  const { text } = i18n;
  const { play } = useSound();
  const [view, dispatch] = useReducer(updateView<Run>, null, start);
  const leaving = useRef<HTMLDialogElement>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [hasOptions, setHasOptions] = useState(false);
  const { read: readElapsed, start: startClock } = useRunClock(durationMs !== undefined, canPause && isLeaving);
  const openedAt = useRef<number | null>(null);
  const isEnterHeld = useHeldEnter();
  const isPadInUse = usePadInUse();
  const [padGuide] = usePadGuide();
  const hasRoom = useMedia(roomForTools);
  const helpedUntil = useRef(-Infinity);

  const askToLeave = useCallback(() => {
    leaving.current?.showModal();
    // The focus on the first button may have scrolled past the question of the dialog.
    leaving.current?.scrollTo(0, 0);
    // Opened again before the news that it closed, it is still the same pause.
    openedAt.current ??= performance.now();
    setIsLeaving(true);
  }, []);
  const closeMenu = () => {
    if (canPause && openedAt.current !== null) dispatch({ type: 'resume', from: openedAt.current, to: performance.now() });
    openedAt.current = null;
    setIsLeaving(false);
  };

  const feedback = view.phase === 'feedback' ? view : null;
  const asked = view.phase === 'question' ? view.run.question : null;
  const ended = view.phase === 'ended' ? view.run : null;
  // The time can end the run under a feedback, which is still the same one.
  const given = feedback?.given ?? null;
  const moment = feedback?.moment ?? null;

  // The first frame draws the question, and the second says that it is on the screen. A hidden tab
  // has no frames, so a question that arrives there only starts to count when the person comes back.
  useEffect(() => {
    if (asked === null) return;
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const at = performance.now();
        startClock(at);
        dispatch({ type: 'shown', at });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [asked, startClock]);

  // Not one long timer from the start: a hidden page delays it, and coming back must not show an old question.
  useEffect(() => {
    if (durationMs === undefined || ended !== null) return;
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      const elapsedMs = readElapsed();
      dispatch({ type: 'time', elapsedMs });
      // At least a little, because a timer can come a fraction of a millisecond early.
      if (elapsedMs < durationMs) timer = setTimeout(check, Math.max(1, durationMs - elapsedMs));
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [asked, ended, durationMs, readElapsed]);

  // A streak shouts like a new rung, so it also sounds like one.
  const playMoment = useEffectEvent((moment: Moment) => play(moment === 'streak' ? 'rung' : moment));
  useEffect(() => {
    if (given !== null && moment !== null) playMoment(moment);
  }, [given, moment]);

  const isHelping = MistakeHelp !== undefined && feedback?.moment === 'miss';
  const isWaiting = isHelping || (MistakeHelp !== undefined && isLeaving);
  useEffect(() => {
    if (given === null || moment === null || isWaiting) return;
    const timer = setTimeout(() => dispatch({ type: 'feedbackOver', elapsedMs: readElapsed() }), holdMs[moment]);
    return () => clearTimeout(timer);
  }, [given, moment, isWaiting, readElapsed]);

  const goOn = () => {
    const now = performance.now();
    // Before this, the press was still the one that answered.
    if (feedback === null || now - feedback.since < skipAfterMs || isEnterHeld()) return;
    helpedUntil.current = now;
    dispatch({ type: 'feedbackOver', elapsedMs: readElapsed() });
  };

  // Typing gives another view, but the run only changes with an answer or on leaving.
  const run: Run = view.run;
  const tellAnswer = useEffectEvent(onAnswer);
  // Before the paint, or a page that closes as soon as the person sees the end would lose the run.
  useLayoutEffect(() => {
    if (run.answers.length > 0) tellAnswer(run);
  }, [run]);

  // Before the paint, so the run never leaves an empty screen behind.
  const tellEnd = useEffectEvent(onEnd);
  useLayoutEffect(() => {
    if (ended !== null) tellEnd(ended);
  }, [ended]);

  const tool = hasRoom ? view.tool : undefined;
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const isDigit = /^[0-9]$/.test(event.key);
    const toolEvent = tool === undefined ? undefined : toolKeys[event.key];
    // Over the whole screen, the shout would cover what the focus goes to, so this only skips it.
    const isUnderShout = event.key === 'Tab' && (moment === 'rung' || moment === 'streak');
    if (!isDigit && toolEvent === undefined && !isUnderShout && !['Enter', 'Escape', 'Backspace'].includes(event.key)) return;
    if (isHelping && event.key !== 'Escape' && !leaving.current?.open) return;
    // It presses the button, as anywhere.
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) return;
    // A key held down is one press. Only erasing repeats.
    if (event.repeat && event.key !== 'Backspace') return event.preventDefault();
    if (leaving.current?.open) return;

    const at = performance.now();
    const focused = event.target instanceof HTMLButtonElement ? event.target : null;
    if (event.key === 'Escape') askToLeave();
    else if (toolEvent !== undefined) dispatch(toolEvent);
    else if (event.key === 'Backspace') dispatch({ type: 'erase', bringsBack: tool !== undefined && !event.repeat });
    else if (isDigit) {
      // Whoever types on the keyboard will press Enter to answer, not to press a focused button.
      focused?.blur();
      startClock(at);
      dispatch({ type: 'digit', digit: event.key, at });
    } else if (focused && !isUnderShout) return;
    else dispatch({ type: 'confirm', at, elapsedMs: readElapsed(), source: 'physical_keyboard' });
    event.preventDefault();
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const onPress = useCallback((key: Key, source: InputSource = 'on_screen_keypad') => {
    const at = performance.now();
    // The keys come where the help was, so this is the second tap of a double one.
    if (source === 'on_screen_keypad' && at - helpedUntil.current < ignorePressMs) return;
    if (key === 'erase') dispatch({ type: 'erase', bringsBack: tool !== undefined });
    else if (key === 'confirm') dispatch({ type: 'confirm', at, elapsedMs: readElapsed(), source });
    else {
      startClock(at);
      dispatch({ type: 'digit', digit: key, at });
    }
  }, [readElapsed, startClock, tool]);

  const onWrite = useCallback((typed: string) => {
    const at = performance.now();
    startClock(at);
    dispatch({ type: 'write', typed, at });
  }, [startClock]);

  const onDrop = useCallback((id: number) => dispatch({ type: 'drop', id }), []);
  const onSwap = useCallback(() => dispatch({ type: 'swap' }), []);

  const splash = useMemo(() => {
    if (feedback === null || feedback.moment === 'miss') return null;
    return { power: feedback.moment !== 'hit' ? 1.8 : praise(i18n, feedback).isGreat ? 1.5 : 0.45 };
    // Only another answer is another splash.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [given]);

  if (view.phase === 'ended') return null;
  const question = view.phase === 'question' ? view.run.question : view.given.question;
  const typed = view.phase === 'question' ? view.typed : view.given.attempt.typed;
  const praised = feedback === null || feedback.moment === 'miss' ? null : praise(i18n, feedback);

  return (
    <main
      className="run"
      data-moment={feedback?.moment}
      data-great={praised?.isGreat || undefined}
      data-tool={tool}
      data-paused={(canPause && isLeaving) || undefined}
      data-pad={isPadInUse ? padGuide : undefined}
      // Keeps the focus off a pressed key, or the next Enter would press it again.
      // In the help, a click gives the focus as anywhere else.
      onMouseDown={(event) => {
        if (!(event.target instanceof Element && event.target.closest('.run-help'))) event.preventDefault();
      }}
    >
      <Water streak={view.run.streak} isAsking={asked !== null} splash={splash} />
      <h1 className="sr-only">{text('app.name')}</h1>
      <div className="run-corner">{corner(view, readElapsed)}</div>
      {tool === undefined || view.kind.tools === undefined || view.kind.tools.length < 2 ? null : (
        <SwapButton tools={view.kind.tools} tool={tool} isAsking={asked !== null} onSwap={onSwap} />
      )}
      <MusicToggle className="run-music" compact />
      <SoundToggle className="run-sound" compact />
      <button
        type="button"
        className="run-leave"
        aria-label={text(leaveTexts.leave)}
        onClick={askToLeave}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
        {isPadInUse && padGuide !== 'none' ? (
          <svg className="pad-menu" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        ) : null}
      </button>
      <div className="run-stage">
        <Question question={question} />
        {tool === undefined ? null : (
          <ToolSketch tool={tool} prompt={question.prompt} keeping={view.keeping} isAsking={asked !== null} onDrop={onDrop} />
        )}
        <AnswerLine typed={typed} right={question.answerSpec.value} isMiss={feedback?.moment === 'miss'} />
        <Note typed={feedback === null ? null : typed} praised={praised} />
      </div>
      {/* It keeps its place under the help, so the question stays where it is while the help is not taller. */}
      <Keypad onPress={onPress} />
      {isHelping || isLeaving ? null : <PadKeys typed={view.phase === 'question' ? view.typed : ''} onPress={onPress} onWrite={onWrite} hasRoom />}
      {isHelping ? (
        <div className="run-help">
          <MistakeHelp feedback={feedback} isPaused={isLeaving} onContinue={goOn} />
        </div>
      ) : null}
      {praised !== null && (feedback?.moment === 'rung' || feedback?.moment === 'streak') ? (
        <Shout praised={praised} onSkip={() => onPress('confirm')} />
      ) : null}
      <LeaveDialog
        ref={leaving}
        texts={leaveTexts}
        isRunning={!canPause}
        onOptions={() => setHasOptions(true)}
        onLeave={() => dispatch({ type: 'leave', elapsedMs: readElapsed() })}
        onClose={closeMenu}
      />
      {hasOptions ? <OptionsDialog isRunning={!canPause} onClose={() => setHasOptions(false)} /> : null}
      <p className="sr-only" role="status">
        {/* Nobody hears what changes under the dialog, so it is said when the dialog closes. */}
        {isLeaving ? '' : (praised?.said ?? announcement(i18n, view))}
      </p>
      {/* Apart from the question, which would be said again with each digit. */}
      <p className="sr-only" aria-live="polite">
        {view.phase !== 'question' ? '' : view.hasSwapped && tool !== undefined ? text('run.tool', { tool: toolName(tool) }) : view.typed || saidKept(i18n, view.keeping)}
      </p>
    </main>
  );
}

interface SwapProps {
  tools: readonly Tool[];
  /** The one in use. */
  tool: Tool;
  isAsking: boolean;
  onSwap(): void;
}

/** The tools of the run side by side, with the one in use lit, and the key that goes to the other. */
const SwapButton = memo(function SwapButton({ tools, tool, isAsking, onSwap }: SwapProps) {
  const { text, message } = useI18n();
  return (
    <button
      type="button"
      className="run-tools"
      aria-disabled={!isAsking}
      onClick={onSwap}
    >
      <span className="sr-only">{`${text('run.swap')}. ${text('run.tool', { tool: toolName(tool) })}.`}</span>
      {tools.map((other) => (
        <span key={other} data-on={other === tool || undefined}>
          {message(toolName(other))}
        </span>
      ))}
      <kbd>T</kbd>
    </button>
  );
});

// Not paragraphs, here and below: a person can put more room between those, and there is none here.
const Question = memo(function Question({ question }: { question: QuestionData }) {
  const { message } = useI18n();
  return (
    <div className="run-question" data-kind={question.prompt.kind}>
      <Digits>{message(describePrompt(question.prompt))}</Digits>
    </div>
  );
});

function AnswerLine({ typed, right, isMiss }: { typed: string; right: number; isMiss: boolean }) {
  const { text } = useI18n();
  const columns = isMiss ? wrongColumns(typed, right) : [...typed].map((digit) => ({ digit, isWrong: false }));
  const answer = columns.map(({ digit }) => digit).join('');
  return (
    <div className="run-answer" role="img" aria-label={`${text(isMiss ? 'run.rightAnswer' : 'run.answer')} ${answer}`}>
      {Array.from({ length: answerCells }, (_, i) => (
        <i key={i} className={columns[i]?.isWrong ? 'run-wrong' : undefined}>
          {columns[i]?.digit}
        </i>
      ))}
    </div>
  );
}

/** Its line is always there, so nothing moves when it fills. `typed` is `null` before the feedback. */
function Note({ typed, praised }: { typed: string | null; praised: Praise | null }) {
  const { text } = useI18n();
  return (
    <div className="run-note">
      {typed === null ? null : praised === null ? (
        <span className="run-said">
          {text('run.typed')} <Digits>{typed}</Digits>
        </span>
      ) : (
        <span className="run-said">
          <Digits>{praised.note}</Digits>
        </span>
      )}
      <WaterEdge />
    </div>
  );
}

/** The whole screen in one color, only for a new rung or for the streak. */
function Shout({ praised, onSkip }: { praised: Praise; onSkip(): void }) {
  const [first = '', ...others] = praised.headlines;
  return (
    // On the click and not on the way down, or the same tap would press what is under it.
    <div className="run-shout" aria-hidden="true" onClick={onSkip}>
      <strong style={{ '--length': first.length } as CSSProperties}>{first}</strong>
      {others.map((headline) => (
        <p key={headline}>{headline}</p>
      ))}
      <p>
        <Digits>{praised.note}</Digits>
      </p>
    </div>
  );
}

/** Said when a number leaves the field, which would be silent. */
function saidKept({ text }: I18n, keeping: Keeping): string {
  const numbers = shownNumbers(keeping).map(({ value }) => value);
  return numbers.length === 0 ? '' : `${text('run.kept')}: ${numbers.join(', ')}`;
}

/** What a screen reader says: the question once it is on the screen, and the answer after a mistake. */
function announcement<Run extends AnyRun>({ text, message }: I18n, view: RunView<Run>): string {
  if (view.phase === 'feedback') return text('run.saidMiss', { answer: view.given.question.answerSpec.value });
  if (view.phase === 'ended' || view.shownAt === null) return '';
  return message(describePrompt(view.run.question.prompt));
}
