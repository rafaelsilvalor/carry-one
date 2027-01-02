import {
  answer,
  leave,
  startClimb,
  type AnsweredInClimb,
  type Answer,
  type Climb,
} from '../../core/engine/climb';
import type { Question } from '../../core/engine/question';
import type { Answered } from '../../core/engine/runStats';
import type { Tool } from '../../core/engine/tools';
import type { ClimbScenario } from '../../core/scenario/loadScenario';
import type { KeptNumber } from '../../core/telemetry/attempt';
import { clearNumbers, dropNumber, keepNumber, nothingKept, shownNumbers, type Keeping } from './keeping';

/** Wide enough for any answer, and the same in every question, so it does not give the size away. */
export const answerCells = 4;

/** A run with this many hits in a row lights the whole screen, once. */
const partyStreak = 10;

/** What the feedback celebrates or explains. A new rung wins over a streak in the same answer. */
export type Moment = 'hit' | 'miss' | 'rung' | 'streak';

/** How long each feedback stays. A mistake needs time to be read. */
export const holdMs: Record<Moment, number> = { hit: 500, miss: 2200, rung: 1400, streak: 1400 };

/** Before this, a second Enter or tap is an accident, and would hide the right answer. */
export const skipAfterMs = 400;

/** What the screen needs from a run of any kind, as the engine gives it. */
export type AnyRun = {
  answers: readonly (Answered & { question: Question })[];
  /** Hits in a row up to now. A test has none. */
  streak?: number;
} & (
  | { state: 'playing'; question: Question }
  | { state: 'ended' }
);
export type InProgress<Run extends AnyRun> = Extract<Run, { state: 'playing' }>;
export type Ended<Run extends AnyRun> = Extract<Run, { state: 'ended' }>;
export type Given<Run extends AnyRun> = Run['answers'][number];

/**
 * `elapsedMs` is how long the run has been on the screen. Only a run that ends with time uses it.
 * `kept` is empty in a run without a tool.
 */
export type TimedAnswer = Answer & { elapsedMs: number; kept: readonly KeptNumber[] };

/** What changes from one kind of run to another. */
export interface RunKind<Run extends AnyRun> {
  /** What lets the person keep numbers on the way to an answer, the first one in use at the start. Without it, there are none. */
  tools?: readonly Tool[];
  /** Returns the same run when nothing was typed. */
  answer(run: Run, given: TimedAnswer): Run;
  leave(run: Run, elapsedMs: number): Ended<Run>;
  /** Only in a run that ends with time: whether it is over. */
  isTimeOver?(run: Run, elapsedMs: number): boolean;
  /** `run` already has the answer, and `before` is without it. */
  momentOf(run: Run, given: Given<Run>, before: Run): Moment;
}

export type RunView<Run extends AnyRun = Climb> = {
  kind: RunKind<Run>;
  /** The one in use, which lasts from one question to the next. */
  tool: Tool | undefined;
} & (
  | {
      phase: 'question';
      run: InProgress<Run>;
      /** `null` until the question is painted. */
      shownAt: number | null;
      firstKeyAt: number | null;
      typed: string;
      keeping: Keeping;
      /** Whether the tool has just changed, with nothing typed or kept since. */
      hasSwapped: boolean;
    }
  /** `run` is already the next one, with its points and streak. */
  | { phase: 'feedback'; run: Run; given: Given<Run>; keeping: Keeping; moment: Moment; since: number }
  | { phase: 'ended'; run: Ended<Run> }
);
export type QuestionView<Run extends AnyRun = Climb> = RunView<Run> & { phase: 'question' };
export type Feedback<Run extends AnyRun = Climb> = RunView<Run> & { phase: 'feedback' };

/** Every `at` comes from the same clock, in milliseconds. */
export type RunEvent =
  | { type: 'shown'; at: number }
  | { type: 'digit'; digit: string; at: number }
  /** The whole number at once, from a way of writing that can change any place. */
  | { type: 'write'; typed: string; at: number }
  /** `bringsBack` says that, with nothing typed, the last kept number returns to the field. */
  | { type: 'erase'; bringsBack: boolean }
  | { type: 'keep' }
  /** Takes one kept number off, or the last one without an `id`. */
  | { type: 'drop'; id?: number }
  | { type: 'clear' }
  /** The next tool, with nothing on the screen yet. */
  | { type: 'swap' }
  | { type: 'confirm'; at: number; elapsedMs: number; source: Answer['inputSource'] }
  | { type: 'feedbackOver'; elapsedMs: number }
  /** After a pause, which the open question leaves out of its time. */
  | { type: 'resume'; from: number; to: number }
  /** Sent when the time of the run may be over. The run decides. */
  | { type: 'time'; elapsedMs: number }
  | { type: 'leave'; elapsedMs: number };

export function viewOf<Run extends AnyRun>(kind: RunKind<Run>, run: Run, tool = kind.tools?.[0]): RunView<Run> {
  if (isEnded(run)) return { kind, tool, phase: 'ended', run };
  if (isInProgress(run)) {
    return { kind, tool, phase: 'question', run, shownAt: null, firstKeyAt: null, typed: '', keeping: nothingKept, hasSwapped: false };
  }
  throw new Error('A run is either in progress or ended');
}

function isInProgress<Run extends AnyRun>(run: Run): run is InProgress<Run> {
  return run.state === 'playing';
}

function isEnded<Run extends AnyRun>(run: Run): run is Ended<Run> {
  return run.state === 'ended';
}

/** Returns the same view when the event has nothing to change. */
export function updateView<Run extends AnyRun>(view: RunView<Run>, event: RunEvent): RunView<Run> {
  const { kind, tool } = view;
  if (view.phase === 'ended') return view;
  if (event.type === 'leave') return { kind, tool, phase: 'ended', run: kind.leave(view.run, event.elapsedMs) };
  if (view.phase === 'question') return updateQuestion(view, event);

  // A digit here cannot answer a question that nobody has seen, so it neither skips nor is kept.
  // The time can end under a feedback, which stays until it has been read. The run ends at once, to be saved.
  if (event.type === 'time') {
    return view.run.state === 'playing' && kind.isTimeOver?.(view.run, event.elapsedMs)
      ? { ...view, run: kind.leave(view.run, event.elapsedMs) }
      : view;
  }
  if (event.type === 'feedbackOver') return nextOf(view, event.elapsedMs);
  const skips = event.type === 'confirm' && view.run.state === 'playing' && event.at - view.since >= skipAfterMs;
  return skips ? nextOf(view, event.elapsedMs) : view;
}

/** What comes after a feedback: the next question, unless there is no time left for one. */
function nextOf<Run extends AnyRun>({ kind, run, tool }: RunView<Run>, elapsedMs: number): RunView<Run> {
  return viewOf(kind, kind.isTimeOver?.(run, elapsedMs) ? kind.leave(run, elapsedMs) : run, tool);
}

function updateQuestion<Run extends AnyRun>(view: QuestionView<Run>, event: RunEvent): RunView<Run> {
  switch (event.type) {
    case 'shown':
      return view.shownAt === null ? { ...view, shownAt: event.at } : view;
    case 'digit':
      return view.typed.length >= answerCells ? view : written(view, view.typed + event.digit, event.at);
    case 'write':
      return event.typed === view.typed ? view : written(view, event.typed, event.at);
    case 'erase':
      return view.typed === '' && event.bringsBack ? bringBack(view) : withKeeping(view, view.keeping, view.typed.slice(0, -1));
    case 'keep': {
      const keeping = keepNumber(view.keeping, view.typed, view.tool, view.run.question);
      return keeping === view.keeping ? view : withKeeping(view, keeping, '');
    }
    case 'drop':
      return withKeeping(view, dropNumber(view.keeping, event.id));
    case 'clear':
      return withKeeping(view, clearNumbers(view.keeping));
    case 'swap': {
      const { tools = [] } = view.kind;
      const next = tools[(tools.findIndex((tool) => tool === view.tool) + 1) % tools.length];
      return next === undefined || next === view.tool ? view : { ...view, tool: next, keeping: clearNumbers(view.keeping), hasSwapped: true };
    }
    case 'resume': {
      const { shownAt, firstKeyAt } = view;
      if (shownAt === null) return view;
      // The question can have come to the screen already under the pause.
      const pausedMs = event.to - Math.max(event.from, shownAt);
      return { ...view, shownAt: shownAt + pausedMs, firstKeyAt: firstKeyAt === null ? null : firstKeyAt + pausedMs };
    }
    case 'confirm':
      return confirm(view, event);
    case 'time':
      return view.kind.isTimeOver?.(view.run, event.elapsedMs) ? nextOf(view, event.elapsedMs) : view;
    default:
      return view;
  }
}

/** A digit can come a few milliseconds before the paint is known: the time starts with it. */
function written<Run extends AnyRun>(view: QuestionView<Run>, typed: string, at: number): QuestionView<Run> {
  return { ...view, typed, shownAt: view.shownAt ?? at, firstKeyAt: view.firstKeyAt ?? at, hasSwapped: false };
}

function bringBack<Run extends AnyRun>(view: QuestionView<Run>): QuestionView<Run> {
  const last = shownNumbers(view.keeping).at(-1);
  return last === undefined ? view : withKeeping(view, dropNumber(view.keeping), String(last.value));
}

function withKeeping<Run extends AnyRun>(view: QuestionView<Run>, keeping: Keeping, typed = view.typed): QuestionView<Run> {
  return keeping === view.keeping && typed === view.typed ? view : { ...view, keeping, typed, hasSwapped: false };
}

function confirm<Run extends AnyRun>(
  view: QuestionView<Run>,
  { at, elapsedMs, source }: RunEvent & { type: 'confirm' },
): RunView<Run> {
  const { kind, tool } = view;
  const shownAt = view.shownAt ?? at;
  const run = kind.answer(view.run, {
    typed: view.typed,
    latencyMs: Math.max(0, at - shownAt),
    firstKeyMs: Math.max(0, (view.firstKeyAt ?? at) - shownAt),
    inputSource: source,
    elapsedMs,
    kept: view.keeping.all,
  });
  // An answer after the time ends the run without being in it, and there is nothing to say about it.
  if (isEnded(run) && run.answers.length === view.run.answers.length) return viewOf(kind, run, tool);
  const given: Given<Run> | undefined = run.answers.at(-1);
  if (run === view.run || given === undefined) return view;
  return { kind, tool, phase: 'feedback', run, given, keeping: view.keeping, moment: kind.momentOf(run, given, view.run), since: at };
}

const climbKind: RunKind<Climb> = { answer, leave, momentOf };

export function startView({ scenario, seed }: { scenario: ClimbScenario; seed: string }): RunView {
  return viewOf(climbKind, startClimb(scenario, seed));
}

function momentOf(run: Climb, given: AnsweredInClimb): Moment {
  if (!given.attempt.isCorrect) return 'miss';
  if (run.rung > given.rung) return 'rung';
  return isPartyStreak(run) ? 'streak' : 'hit';
}

export function isPartyStreak({ streak }: { streak: number }): boolean {
  return streak === partyStreak;
}

export function mistakesLeft({ scenario, answers }: Climb): number {
  return scenario.end.mistakes - answers.filter(({ attempt }) => !attempt.isCorrect).length;
}

/** The right answer, digit by digit, compared from the units. An extra digit lights an empty column. */
export function wrongColumns(typed: string, right: number): { digit: string; isWrong: boolean }[] {
  const digits = String(right);
  const width = Math.max(typed.length, digits.length);
  const given = typed.padStart(width, '0');
  return [...digits.padStart(width)].map((digit, i) => ({
    digit: digit.trim(),
    isWrong: (digit.trim() || '0') !== given[i],
  }));
}
