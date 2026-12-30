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

/** Then the text goes away, or it would say another time than the clock beside it. */
const spokenFor = 3;

/** The moment that has just come. `null` in between, and when the run starts with that time or less. */
export function spokenSeconds(durationMs: number, left: number): number | null {
  return spokenAt.find((seconds) => left <= seconds && left > seconds - spokenFor && seconds * 1000 < durationMs) ?? null;
}
