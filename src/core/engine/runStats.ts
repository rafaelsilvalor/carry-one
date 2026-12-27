import type { ScenarioRules } from '../scenario/format';
import type { Attempt } from '../telemetry/attempt';
import { endBonus } from './scoring';

/** The numbers at the end of a run of any kind. */
export interface RunStats {
  /** Without the bonus. */
  points: number;
  bonus: number;
  /** `points` plus `bonus`. */
  total: number;
  hits: number;
  mistakes: number;
  /** From 0 to 1, or `null` without answers. */
  accuracy: number | null;
  /** The median time of every answer, mistakes included, or `null` without answers. */
  medianMs: number | null;
  bestStreak: number;
}

export interface Answered {
  attempt: Attempt;
}

export function runStats(
  scoring: ScenarioRules['scoring'],
  points: number,
  answers: readonly Answered[],
): RunStats {
  const hits = countHits(answers);
  const mistakes = answers.length - hits;
  const bonus = endBonus(scoring, { points, hits, mistakes });
  const typical = median(answers.map(({ attempt }) => attempt.latencyMs));
  return {
    points,
    bonus,
    total: points + bonus,
    hits,
    mistakes,
    accuracy: answers.length === 0 ? null : hits / answers.length,
    medianMs: typical === null ? null : Math.round(typical),
    bestStreak: bestStreak(answers),
  };
}

export function countHits(answers: readonly Answered[]): number {
  return answers.filter(({ attempt }) => attempt.isCorrect).length;
}

function bestStreak(answers: readonly Answered[]): number {
  let best = 0;
  let current = 0;
  for (const { attempt } of answers) {
    current = attempt.isCorrect ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

export function median(values: readonly number[]): number | null {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length / 2;
  const [low, high] = [sorted[Math.ceil(middle) - 1], sorted[Math.floor(middle)]];
  return low === undefined || high === undefined ? null : (low + high) / 2;
}
