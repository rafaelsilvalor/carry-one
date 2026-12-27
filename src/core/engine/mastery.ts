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
   * The answers that still count: keep these, and add the next one. Empty after a move. If there
   * is no level to move to, the person stays, so keep the answers passed in instead.
   */
  counting: readonly LevelAnswer[];
}

/**
 * Judges one level after an answer. `answers` are only of that level, the oldest first.
 * `targetTime` is the personal one, in milliseconds, and also judges the answers given before it
 * changed. An answer in exactly that time is in time.
 */
export function checkMastery(
  { window, up, down, mastered }: MasteryRules,
  targetTime: number,
  answers: readonly LevelAnswer[],
): MasteryCheck {
  const last = answers.slice(-window);
  if (last.length < window) {
    return { mastery: null, isMastered: false, suggestedTargetTime: null, move: null, counting: last };
  }
  const hits = last.filter(({ isCorrect }) => isCorrect);
  // A fraction of a millisecond is rounded first, as in the points.
  const hitsInTime = hits.filter(({ latencyMs }) => Math.round(latencyMs) <= targetTime).length;
  const mastery = hitsInTime / window;
  const isMastered = mastery >= mastered.from;
  const move = hitsInTime >= up.hitsInTime ? 'up' : hits.length < down.hitsBelow ? 'down' : null;
  return {
    mastery,
    isMastered,
    suggestedTargetTime: isMastered ? shorten(targetTime, mastered.targetTimeCut) : null,
    move,
    counting: move === null ? last : [],
  };
}

/** Whole hundredths keep the product exact, so a half always goes up. */
function shorten(targetTime: number, cut: number): number {
  return Math.round((targetTime * (100 - Math.round(cut * 100))) / 100);
}
