import type { Attempt } from '../telemetry/attempt';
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

/** Call it for every answer of every run: the ones that change nothing return the same reviews. */
export function recordAnswer(
  reviews: Reviews,
  { skillTag, isCorrect }: Pick<Attempt, 'skillTag' | 'isCorrect'>,
  { today, inTraining, rules }: ReviewContext,
): Reviews {
  const queue = reviews.queue.filter((review) => review.skillTag !== skillTag);
  const firm = reviews.firm.filter((tag) => tag !== skillTag);
  if (!isCorrect) {
    return { queue: [...queue, { skillTag, passed: 0, hits: 0, dueOn: today + rules.intervals[0] }], firm };
  }

  const review = reviews.queue.find((queued) => queued.skillTag === skillTag);
  if (!inTraining || review === undefined || review.dueOn > today) return reviews;
  const hits = review.hits + 1;
  if (hits < rules.hits) return { queue: [...queue, { ...review, hits }], firm };
  const passed = review.passed + 1;
  const interval = rules.intervals[passed];
  if (interval === undefined) return { queue, firm: [...firm, skillTag] };
  return { queue: [...queue, { skillTag, passed, hits: 0, dueOn: today + interval }], firm };
}

/** The levels to review today: the longest overdue first and, on a tie, the one whose review changed longest ago. */
export function dueReviews({ queue }: Reviews, today: number): SkillTag[] {
  return queue
    .filter(({ dueOn }) => dueOn <= today)
    .toSorted((a, b) => a.dueOn - b.dueOn)
    .map(({ skillTag }) => skillTag);
}
