import type { Attempt } from '../telemetry/attempt';

/** The thresholds. `up.hitsInTime` must be at least `down.hitsBelow`, and none above `window`. */
export interface MasteryRules {
  /** How many of the last answers count, at least 1. With fewer answers, nothing is measured. */
  window: number;
  /** Rises with this many answers both correct and in time. */
  up: { hitsInTime: number };
  /** Falls with fewer correct answers than this, however fast or slow. */
  down: { hitsBelow: number };
  /** Both are fractions from 0 to 1, in whole hundredths. */
  mastered: { from: number; targetTimeCut: number };
}

/** False at the end of the track, where the person stays and keeps the count. */
export interface PossibleMoves {
  up: boolean;
  down: boolean;
}

/** Points are not here on purpose: docs/adr/0003. */
export type LevelAnswer = Pick<Attempt, 'isCorrect' | 'latencyMs'>;

export interface MasteryCheck {
  /** The part of the window that is correct and in time, from 0 to 1. `null` until the window is full. */
  mastery: number | null;
  isMastered: boolean;
  /** A shorter target time to offer, in milliseconds. `null` if the level is not mastered. */
  suggestedTargetTime: number | null;
  move: 'up' | 'down' | null;
  /**
   * The answers that still count: keep these, and add the next one. Empty after a move, so whoever
   * wants to go on showing a level as mastered keeps `isMastered` from this check.
   */
  counting: readonly LevelAnswer[];
}

/**
 * Judges one level after an answer. `answers` are only of that level, the oldest first.
 * `targetTime` is the personal one, in milliseconds, and also judges the answers given before it
 * changed. Both times are rounded to the millisecond, as in the points, and an equal one is in time.
 */
export function checkMastery(
  { window, up, down, mastered }: MasteryRules,
  targetTime: number,
  answers: readonly LevelAnswer[],
  possible: PossibleMoves,
): MasteryCheck {
  const last = answers.slice(-window);
  if (last.length < window) {
    return { mastery: null, isMastered: false, suggestedTargetTime: null, move: null, counting: last };
  }
  const hits = last.filter(({ isCorrect }) => isCorrect);
  const hitsInTime = countInTime(last, targetTime);
  const mastery = hitsInTime / window;
  const isMastered = mastery >= mastered.from;
  const deserved = hitsInTime >= up.hitsInTime ? 'up' : hits.length < down.hitsBelow ? 'down' : null;
  const move = deserved !== null && possible[deserved] ? deserved : null;
  return {
    mastery,
    isMastered,
    suggestedTargetTime: isMastered ? shorten(targetTime, mastered.targetTimeCut) : null,
    move,
    counting: move === null ? last : [],
  };
}

/** The answers that are both correct and in time, as the mastery counts them. */
export function countInTime(answers: readonly LevelAnswer[], targetTime: number): number {
  return answers.filter(({ isCorrect, latencyMs }) => isCorrect && Math.round(latencyMs) <= Math.round(targetTime)).length;
}

/** Whole hundredths keep the product exact, so a half always goes up. */
function shorten(targetTime: number, cut: number): number {
  return Math.round((targetTime * (100 - Math.round(cut * 100))) / 100);
}
