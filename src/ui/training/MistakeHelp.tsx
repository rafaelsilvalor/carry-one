import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import type { Question } from '../../core/engine/question';
import { explain, toolFor, type Explanation } from '../../core/engine/shortcut';
import { readMistake } from '../../core/validators/readMistake';
import { useI18n } from '../i18n/useI18n';
import { Digits } from '../run/Digits';
import { PadGlyph } from '../navigation/PadGlyph';
import { usePadInUse } from '../navigation/padInUse';
import { Keypad, type Key } from '../run/Keypad';
import { PadKeys } from '../run/PadKeys';
import { answerCells } from '../run/runView';
import { roomForTools } from '../run/tools';
import { toolName } from '../run/toolText';
import { useEarlyPressGuard } from '../useEarlyPressGuard';
import { useMedia } from '../useMedia';
import { useSpeaking } from '../useSpeaking';
import './mistakeHelp.css';
import {
  isOver,
  longest,
  piecesOf,
  rewrittenPieces,
  saidOfSteps,
  solvedPieces,
  textOf,
  together,
  updateSteps,
  type Piece,
} from './mistakeHelpView';

interface Props {
  question: Question;
  /** The wrong answer, as typed. */
  typed: string;
  /** While something is over the screen, as the dialog to leave: no key works here and nothing is said. */
  isPaused: boolean;
  onContinue(): void;
}

/**
 * After a mistake in the Training, in the place of the keys: what the answer shows about the mistake,
 * and a shortcut for that very question. Every key is its own while it is on the screen, except Escape.
 */
export function MistakeHelp({ question, typed, isPaused, onContinue }: Props) {
  const explanation = useMemo(() => explain(question), [question]);
  const [isInSteps, setIsInSteps] = useState(false);
  if (isInSteps && explanation.kind === 'shortcut') {
    return <Steps question={question} explanation={explanation} isPaused={isPaused} onContinue={onContinue} />;
  }
  return (
    <Hint
      question={question}
      typed={typed}
      explanation={explanation}
      isPaused={isPaused}
      onSteps={() => setIsInSteps(true)}
      onContinue={onContinue}
    />
  );
}

interface HintProps extends Props {
  explanation: Explanation;
  onSteps(): void;
}

function Hint({ question, typed, explanation, isPaused, onSteps, onContinue }: HintProps) {
  const i18n = useI18n();
  const { text, message } = i18n;
  const [isShowingNeighbors, setIsShowingNeighbors] = useState(false);
  // Again when the neighbors open: the button to go on takes the focus, and the second press would close them.
  const ignoreEarlyPress = useEarlyPressGuard(true, isShowingNeighbors);
  const isSpeaking = useSpeaking();
  const goOn = useFocus<HTMLButtonElement>(isPaused);
  useKeys(isPaused, (key) => {
    // As a click, so the guard holds it too.
    if (key === 'confirm') goOn.current?.click();
  });

  const mistake = useMemo(() => readMistake(question, typed), [question, typed]);
  const idea = message(explanation.idea);
  const isShortcut = explanation.kind === 'shortcut';
  const hasNeighbors = !isShortcut && explanation.neighbors.length > 0;
  const lines = isShortcut
    ? [rewrittenPieces(i18n, question, explanation.rewritten)]
    : (isShowingNeighbors ? explanation.neighbors : [explanation.fact]).map((known) => solvedPieces(i18n, known));
  // Nothing more to open: the idea takes the place of an equality that is already on the screen.
  const isIdeaTheLine = !isShortcut && !hasNeighbors && mistake !== null;
  const sentence = mistake === null || isShowingNeighbors ? idea : message(mistake);
  // Also to who took none, to know which one to take. A phone has no tools.
  const tool = toolFor(question, explanation);
  const hasTools = useMedia(roomForTools);
  const toolText = hasTools && tool !== undefined ? text('help.tool', { tool: toolName(tool) }) : null;
  const said = [sentence, ...(isIdeaTheLine ? [idea] : lines.map(textOf)), ...(toolText === null ? [] : [toolText])].join(' ');

  return (
    <div className="mistake-help mistake-hint" onClickCapture={ignoreEarlyPress}>
      <div className="mistake-body">
        <p className="mistake-words">{together(sentence)}</p>
        {/* Side by side, or the help would be taller than the keys and move the question. */}
        <div className="mistake-row">
          {isIdeaTheLine ? (
            <p className="mistake-words">{together(idea)}</p>
          ) : (
            <div className="mistake-lines" style={lengthOf(lines.map(textOf))}>
              {lines.map((line, i) => (
                <p key={i} data-asked={(isShowingNeighbors && textOf(line) === factText(i18n, explanation)) || undefined}>
                  <Written pieces={line} />
                </p>
              ))}
            </div>
          )}
          {toolText === null ? null : <p className="mistake-tool">{toolText}</p>}
        </div>
      </div>
      <div className="mistake-actions">
        {isShortcut || (hasNeighbors && !isShowingNeighbors) ? (
          <button
            type="button"
            onClick={() => {
              if (isShortcut) return onSteps();
              setIsShowingNeighbors(true);
              goOn.current?.focus();
            }}
          >
            <PadA />
            {text(isShortcut ? 'help.steps' : 'help.neighbors')}
          </button>
        ) : null}
        <button type="button" className="mistake-go-on" ref={goOn} onClick={onContinue}>
          <PadA />
          {text('help.continue')}
        </button>
      </div>
      <p className="sr-only" aria-live="polite">
        {isSpeaking && !isPaused ? said : ''}
      </p>
    </div>
  );
}

function factText(i18n: ReturnType<typeof useI18n>, explanation: Explanation): string | null {
  return explanation.kind === 'fact' ? textOf(solvedPieces(i18n, explanation.fact)) : null;
}

interface StepsProps extends Omit<Props, 'typed'> {
  explanation: Extract<Explanation, { kind: 'shortcut' }>;
}

function Steps({ question, explanation, isPaused, onContinue }: StepsProps) {
  const i18n = useI18n();
  const { text, message } = i18n;
  const { idea, rewritten, steps } = explanation;
  const [view, dispatch] = useReducer(updateSteps, { steps, done: [], typed: '' });
  const isSpeaking = useSpeaking();
  // The keys come under the button that opened the steps. Only taps wait: whoever types means every digit.
  const ignoreEarlyTap = useEarlyPressGuard(true);
  const panel = useFocus<HTMLDivElement>(isPaused);
  const goOn = useRef<HTMLButtonElement>(null);
  const isDone = isOver(view);
  const press = useCallback((key: Key) => dispatch({ press: key }), []);
  const write = useCallback((typed: string) => dispatch({ write: typed }), []);
  useKeys(isPaused, (key) => {
    if (isDone) {
      if (key === 'confirm') goOn.current?.click();
      return;
    }
    // Whoever types will press Enter to answer, not to press a focused button.
    if (key !== 'confirm') panel.current?.focus({ preventScroll: true });
    press(key);
  });

  const at = view.done.length;
  const current = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // In braces: some browsers return a promise, and React would take it for the end of the effect.
    void current.current?.scrollIntoView({ block: 'nearest' });
  }, [at]);

  const first = steps[0]?.startWith;
  const words = [message(idea), ...(first ? [message({ key: 'help.startWith', values: { calculation: first } })] : [])].join(' ');
  const title = rewrittenPieces(i18n, question, rewritten);
  const rows = steps.map(({ calculation }) => piecesOf(i18n, calculation));
  const said = [...(at === 0 ? [words] : []), saidOfSteps(i18n, view)].join(' ');

  return (
    <div className="mistake-help mistake-steps" role="group" aria-label={text('help.stepsTitle')} tabIndex={-1} ref={panel}>
      <div className="mistake-body">
        <div className="mistake-head">
          <p className="mistake-words">{together(words)}</p>
          <button type="button" data-hidden={isDone || undefined} disabled={isDone} onClick={() => dispatch('seeAnswer')}>
            {text('help.answer')}
          </button>
        </div>
        <div className="mistake-lines" style={lengthOf([textOf(title)])}>
          <p>
            <Written pieces={title} />
          </p>
        </div>
        <ol
          className="mistake-list"
          style={lengthOf(rows.map((row) => `${textOf(row)} = 0.000 ${text('run.typed')} 0000`))}
        >
          {rows.map((row, i) => {
            const given = view.done[i];
            const step = steps[i];
            // One that is still to come would say the result of this one. It only keeps its place.
            const state = i < at ? 'done' : i === at ? 'now' : 'later';
            return (
              <li key={i} data-state={state} aria-hidden={state === 'later' || undefined} ref={i === Math.min(at, steps.length - 1) ? current : undefined}>
                {given === undefined || step === undefined ? (
                  <>
                    <Written pieces={[...row, { text: ' = ', isNew: false }]} />
                    <Cells typed={state === 'now' ? view.typed : ''} />
                  </>
                ) : (
                  <Written pieces={solvedPieces(i18n, step)} />
                )}
                {given === undefined || given.isRight || given.given === null ? null : (
                  <small>
                    {text('run.typed')} <Digits>{given.given}</Digits>
                  </small>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="mistake-keys" onPointerDownCapture={ignoreEarlyTap}>
        {isDone ? <GoOn ref={goOn} isPaused={isPaused} onContinue={onContinue} /> : (
          <>
            <Keypad onPress={press} />
            {isPaused ? null : <PadKeys typed={view.typed} onPress={press} onWrite={write} />}
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">
        {isSpeaking && !isPaused ? said : ''}
      </p>
      {/* Apart from the step, which would be said again with each digit. */}
      <p className="sr-only" aria-live="polite">
        {isPaused ? '' : view.typed}
      </p>
    </div>
  );
}

interface GoOnProps {
  ref: React.RefObject<HTMLButtonElement | null>;
  isPaused: boolean;
  onContinue(): void;
}

/** Comes in the place of the keys after the last step. The second press of that step must not hide the answer. */
function GoOn({ ref, isPaused, onContinue }: GoOnProps) {
  const { text } = useI18n();
  const ignoreEarlyPress = useEarlyPressGuard(true);
  useEffect(() => {
    if (!isPaused) ref.current?.focus({ preventScroll: true });
  }, [isPaused, ref]);
  return (
    <button type="button" className="mistake-go-on" ref={ref} onClickCapture={ignoreEarlyPress} onClick={onContinue}>
      <PadA />
      {text('help.continue')}
    </button>
  );
}

/** Says that A presses this one, while a pad is in use and the focus is here. */
function PadA() {
  return usePadInUse() ? (
    <span className="pad-a" aria-hidden="true">
      <PadGlyph button="a" />
    </span>
  ) : null;
}

/** One calculation: digits in cells of one width, and what the shortcut changed in another color. */
function Written({ pieces }: { pieces: readonly Piece[] }) {
  return (
    <>
      <span className="digits" aria-hidden="true">
        {pieces.map(({ text, isNew }, i) => {
          const characters = [...text].map((character, k) => (/\d/.test(character) ? <i key={k}>{character}</i> : character));
          return isNew ? <b key={i}>{characters}</b> : <span key={i}>{characters}</span>;
        })}
      </span>
      <span className="sr-only">{textOf(pieces)}</span>
    </>
  );
}

function Cells({ typed }: { typed: string }) {
  const { text } = useI18n();
  return (
    <span className="mistake-cells" role="img" aria-label={`${text('run.answer')} ${typed}`}>
      {Array.from({ length: answerCells }, (_, i) => (
        <i key={i}>{typed[i]}</i>
      ))}
    </span>
  );
}

function lengthOf(lines: readonly string[]): CSSProperties {
  return { '--length': longest(lines) } as CSSProperties;
}

/** Has the focus from the start, and again when nothing is over the screen any more. */
function useFocus<Place extends HTMLElement>(isPaused: boolean) {
  const place = useRef<Place>(null);
  useEffect(() => {
    if (!isPaused) place.current?.focus({ preventScroll: true });
  }, [isPaused]);
  return place;
}

/** The keyboard, in the keys of the screen. A focused button keeps its Enter. */
function useKeys(isPaused: boolean, onPress: (key: Key) => void) {
  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (isPaused || event.ctrlKey || event.metaKey || event.altKey) return;
    const isDigit = /^[0-9]$/.test(event.key);
    if (!isDigit && event.key !== 'Enter' && event.key !== 'Backspace') return;
    // A key held down is one press. Only erasing repeats.
    if (event.repeat && event.key !== 'Backspace') return event.preventDefault();
    if (event.key === 'Enter' && event.target instanceof HTMLButtonElement) return;
    event.preventDefault();
    onPress(isDigit ? event.key : event.key === 'Enter' ? 'confirm' : 'erase');
  });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
