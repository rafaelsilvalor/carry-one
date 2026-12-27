import {
  answer,
  leave,
  startClimb,
  type AnsweredInClimb,
  type Answer,
  type Climb,
  type ClimbInProgress,
  type EndedClimb,
} from '../../core/engine/climb';
import type { ClimbScenario } from '../../core/scenario/loadScenario';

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

export type RunView =
  | {
      phase: 'question';
      run: ClimbInProgress;
      /** `null` until the question is painted. */
      shownAt: number | null;
      firstKeyAt: number | null;
      typed: string;
    }
  /** `run` is already the next one, with its points and streak. */
  | { phase: 'feedback'; run: Climb; given: AnsweredInClimb; moment: Moment; since: number }
  | { phase: 'ended'; run: EndedClimb };

/** Every `at` comes from the same clock, in milliseconds. */
export type RunEvent =
  | { type: 'shown'; at: number }
  | { type: 'digit'; digit: string; at: number }
  | { type: 'erase' }
  | { type: 'confirm'; at: number; source: Answer['inputSource'] }
  | { type: 'feedbackOver' }
  | { type: 'leave' };

export function startView({ scenario, seed }: { scenario: ClimbScenario; seed: string }): RunView {
  return viewOf(startClimb(scenario, seed));
}

/** Returns the same view when the event has nothing to change. */
export function updateView(view: RunView, event: RunEvent): RunView {
  if (view.phase === 'ended') return view;
  if (event.type === 'leave') return { phase: 'ended', run: leave(view.run) };
  if (view.phase === 'question') return updateQuestion(view, event);

  // A digit here cannot answer a question that nobody has seen, so it neither skips nor is kept.
  if (event.type === 'feedbackOver') return viewOf(view.run);
  const skips = event.type === 'confirm' && view.run.state === 'playing' && event.at - view.since >= skipAfterMs;
  return skips ? viewOf(view.run) : view;
}

function updateQuestion(view: RunView & { phase: 'question' }, event: RunEvent): RunView {
  switch (event.type) {
    case 'shown':
      return view.shownAt === null ? { ...view, shownAt: event.at } : view;
    case 'digit':
      if (view.typed.length >= answerCells) return view;
      return {
        ...view,
        typed: view.typed + event.digit,
        // A digit can come a few milliseconds before the paint is known: the time starts with it.
        shownAt: view.shownAt ?? event.at,
        firstKeyAt: view.firstKeyAt ?? event.at,
      };
    case 'erase':
      return view.typed === '' ? view : { ...view, typed: view.typed.slice(0, -1) };
    case 'confirm':
      return confirm(view, event.at, event.source);
    default:
      return view;
  }
}

function confirm(view: RunView & { phase: 'question' }, at: number, inputSource: Answer['inputSource']): RunView {
  const shownAt = view.shownAt ?? at;
  const run = answer(view.run, {
    typed: view.typed,
    latencyMs: Math.max(0, at - shownAt),
    firstKeyMs: Math.max(0, (view.firstKeyAt ?? at) - shownAt),
    inputSource,
  });
  const given = run.answers.at(-1);
  if (run === view.run || given === undefined) return view;
  return { phase: 'feedback', run, given, moment: momentOf(run, given), since: at };
}

function momentOf(run: Climb, given: AnsweredInClimb): Moment {
  if (!given.attempt.isCorrect) return 'miss';
  if (run.rung > given.rung) return 'rung';
  return isPartyStreak(run) ? 'streak' : 'hit';
}

export function isPartyStreak(run: Climb): boolean {
  return run.streak === partyStreak;
}

function viewOf(run: Climb): RunView {
  if (run.state === 'ended') return { phase: 'ended', run };
  return { phase: 'question', run, shownAt: null, firstKeyAt: null, typed: '' };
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
