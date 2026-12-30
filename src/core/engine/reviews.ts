import { isDirect, type TrainingAttempt } from '../telemetry/attempt';
import type { SkillTag } from './question';

export interface ReviewRules {
  /** Days from one review to the next, each a whole number from 1 up. */
  intervals: readonly [number, ...number[]];
  /** Right answers that pass a review, from 1 up. */
  hits: number;
}

export interface QueuedReview {
  /** The level alone, without the error type: docs/adr/0013. */
  skillTag: SkillTag;
  /** Reviews passed since the last mistake. */
  passed: number;
  /** Right answers so far in the review that is due. */
  hits: number;
  dueOn: number;
}

/**
 * What is left to review, as plain data. A level is in one of the two lists or in none.
 * A day is a whole number that grows by 1 at each midnight of the player's calendar. The caller
 * counts it, always from the same start.
 */
export interface Reviews {
  queue: readonly QueuedReview[];
  /** Levels that passed the last review and had no mistake since. */
  firm: readonly SkillTag[];
}

export const noReviews: Reviews = { queue: [], firm: [] };

export interface ReviewContext {
  today: number;
  /** Mistakes count in any run, but a review only happens in the Training. */
  inTraining: boolean;
  rules: ReviewRules;
}

/**
 * Call it for every answer of every run: the ones that change nothing return the same reviews. Any mistake
 * counts, and only a direct hit passes a review.
 */
export function recordAnswer(
  reviews: Reviews,
  { skillTag, isCorrect, kept }: Pick<TrainingAttempt, 'skillTag' | 'isCorrect' | 'kept'>,
  { today, inTraining, rules }: ReviewContext,
): Reviews {
  const queue = reviews.queue.filter((review) => review.skillTag !== skillTag);
  const firm = reviews.firm.filter((tag) => tag !== skillTag);
  if (!isCorrect) {
    return { queue: [...queue, { skillTag, passed: 0, hits: 0, dueOn: today + rules.intervals[0] }], firm };
  }

  const review = reviews.queue.find((queued) => queued.skillTag === skillTag);
  if (!inTraining || !isDirect({ kept }) || review === undefined || !isDue(review, today, rules)) return reviews;
  const hits = review.hits + 1;
  if (hits < rules.hits) return { queue: [...queue, { ...review, hits }], firm };
  const passed = review.passed + 1;
  const interval = rules.intervals[passed];
  if (interval === undefined) return { queue, firm: [...firm, skillTag] };
  return { queue: [...queue, { skillTag, passed, hits: 0, dueOn: today + interval }], firm };
}

/** Crossing the date line can take the calendar of a person this many days back. */
export const travelDays = 2;

/** Further away than any review can be: it was marked while the clock of the device was ahead. */
function isMisdated({ dueOn }: QueuedReview, today: number, { intervals }: ReviewRules): boolean {
  return dueOn > today + Math.max(...intervals) + travelDays;
}

function isDue(review: QueuedReview, today: number, rules: ReviewRules): boolean {
  return review.dueOn <= today || isMisdated(review, today, rules);
}

/**
 * The levels to review today: the longest overdue first and, on a tie, the one whose review changed
 * longest ago. One with an impossible date comes before all, or a long queue would go on hiding it.
 */
export function dueReviews({ queue }: Reviews, today: number, rules: ReviewRules): SkillTag[] {
  const misdated = (review: QueuedReview) => Number(isMisdated(review, today, rules));
  return queue
    .filter((review) => isDue(review, today, rules))
    .toSorted((a, b) => misdated(b) - misdated(a) || a.dueOn - b.dueOn)
    .map(({ skillTag }) => skillTag);
}
