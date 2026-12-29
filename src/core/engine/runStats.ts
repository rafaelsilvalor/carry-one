import type { ScenarioRules } from '../scenario/format';
import type { Attempt } from '../telemetry/attempt';
import type { SkillTag } from './question';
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

/**
 * The level with the lowest accuracy. On a tie, the slowest against the reference time that each
 * answer had, so a run without mistakes has one too. `null` only without answers.
 */
export function weakPoint<Given extends Answered>(answers: readonly Given[], refMsOf: (given: Given) => number): SkillTag | null {
  const answered = new Set(answers.map(({ attempt }) => attempt.skillTag));
  const levels = [...answered].map((skillTag) => {
    const ofLevel = answers.filter(({ attempt }) => attempt.skillTag === skillTag);
    const slowness = ofLevel.map((given) => given.attempt.latencyMs / refMsOf(given));
    return { skillTag, accuracy: countHits(ofLevel) / ofLevel.length, slowness: median(slowness) ?? 0 };
  });
  // The sort is stable: if everything ties, the level seen first stays first.
  levels.sort((a, b) => a.accuracy - b.accuracy || b.slowness - a.slowness);
  return levels[0]?.skillTag ?? null;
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
