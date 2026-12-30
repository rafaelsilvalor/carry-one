import { answerSprint, leaveSprint, startSprint, type Sprint } from '../../core/engine/sprint';
import type { SprintScenario } from '../../core/scenario/loadScenario';
import { viewOf, type RunKind, type RunView } from './runView';

const sprintKind: RunKind<Sprint> = {
  answer: answerSprint,
  leave: leaveSprint,
  isTimeOver: ({ scenario }, elapsedMs) => elapsedMs >= scenario.durationMs,
  // A party for a streak would take time from who plays well, so every hit waits the same.
  momentOf: (_run, { attempt }) => (attempt.isCorrect ? 'hit' : 'miss'),
};

export function openSprint({ scenario, seed }: { scenario: SprintScenario; seed: string }): RunView<Sprint> {
  return viewOf(sprintKind, startSprint(scenario, seed));
}

/** Whole seconds still left. It only says zero when the time is over. */
export function secondsLeft(durationMs: number, elapsedMs: number): number {
  return Math.ceil(Math.max(0, durationMs - elapsedMs) / 1000);
}

/** As on a stopwatch. */
export function clockText(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** When a screen reader says the time: few enough not to talk over the questions. */
const spokenAt = [60, 30, 10];

/** The last of those moments that has passed. `null` before the first, and when the run starts with less than it. */
export function spokenSeconds(durationMs: number, left: number): number | null {
  return spokenAt.findLast((seconds) => left <= seconds && seconds * 1000 < durationMs) ?? null;
}
