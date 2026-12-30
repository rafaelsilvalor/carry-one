import type { TrainingRules } from '../scenario/format';
import { isDirect, type TrainingAttempt } from '../telemetry/attempt';
import { checkMastery, type LevelAnswer } from './mastery';
import type { SkillTag } from './question';
import { noReviews, recordAnswer, type Reviews } from './reviews';

/** What the Training knows about a person from one run to the next, as plain data. */
export interface TrainingProgress {
  /** Where the person is. It must be a level of the track. */
  level: SkillTag;
  /** The answers that count for the mastery of `level`, the oldest first. */
  counting: readonly LevelAnswer[];
  /** Personal, in milliseconds. A level without one uses its reference time. */
  targetTimes: Readonly<Partial<Record<SkillTag, number>>>;
  /** The levels that were mastered the last time they could be measured, even if the person has moved on. */
  mastered: readonly SkillTag[];
  reviews: Reviews;
}

export interface LevelMove {
  direction: 'up' | 'down';
  from: SkillTag;
  to: SkillTag;
}

/** A shorter target time that the person can take or not. Only the last level of the track gives one. */
export interface TargetTimeOffer {
  level: SkillTag;
  /** In milliseconds. */
  targetTime: number;
}

export interface RecordedAnswer {
  progress: TrainingProgress;
  move: LevelMove | null;
  /** What the answer says about the level where the person was. `null` when it could not be measured. */
  measured: { level: SkillTag; offer: TargetTimeOffer | null } | null;
}

/** For who skips the placement test: the first level, and nothing measured. */
export function startOfTrack({ track }: TrainingRules): TrainingProgress {
  const [first] = track;
  if (first === undefined) throw new Error('The track has no levels');
  return { level: first.skill, counting: [], targetTimes: {}, mastered: [], reviews: noReviews };
}

/** The rules of a level, and where it is in the track. 0 is the first. */
export function levelOf({ track }: TrainingRules, skill: SkillTag): TrainingRules['track'][number] & { index: number } {
  const index = track.findIndex((level) => level.skill === skill);
  const found = track[index];
  if (found === undefined) throw new Error(`The track has no level ${skill}`);
  return { ...found, index };
}

/** An answer of the Training. Every one counts for the reviews, and only the direct ones of `level` for its mastery. */
export function recordInTraining(
  rules: TrainingRules,
  before: TrainingProgress,
  attempt: Pick<TrainingAttempt, 'skillTag' | 'isCorrect' | 'latencyMs' | 'kept'>,
  today: number,
): RecordedAnswer {
  const reviews = recordAnswer(before.reviews, attempt, { today, inTraining: true, rules: rules.reviews });
  const progress = { ...before, reviews };
  const { level } = progress;
  if (attempt.skillTag !== level || !isDirect(attempt)) return { progress, move: null, measured: null };

  const { refMs, index } = levelOf(rules, level);
  const targetTime = progress.targetTimes[level] ?? refMs;
  const { isCorrect, latencyMs } = attempt;
  const next = { up: rules.track[index + 1], down: rules.track[index - 1] };
  const check = checkMastery(rules.mastery, targetTime, [...progress.counting, { isCorrect, latencyMs }], {
    up: next.up !== undefined,
    down: next.down !== undefined,
  });
  // Until the window is full there is nothing to say, so a level that was mastered stays so.
  const others = progress.mastered.filter((skill) => skill !== level);
  const mastered = check.mastery === null ? progress.mastered : check.isMastered ? [...others, level] : others;
  // Anywhere else, the level only counts again after a fall, and a shorter time would hold the person there: docs/adr/0021.
  const offer = next.up === undefined ? offerOf(level, targetTime, check.suggestedTargetTime) : null;
  const to = check.move === null ? undefined : next[check.move];
  return {
    progress: { ...progress, level: to?.skill ?? level, counting: check.counting, mastered },
    move: check.move === null || to === undefined ? null : { direction: check.move, from: level, to: to.skill },
    measured: check.mastery === null ? null : { level, offer },
  };
}

/** The new time judges the next answers, and also the ones that still count. */
export function acceptOffer(progress: TrainingProgress, { level, targetTime }: TargetTimeOffer): TrainingProgress {
  return { ...progress, targetTimes: { ...progress.targetTimes, [level]: targetTime } };
}

/** In milliseconds. Nobody reads a question and types the answer in less, so nothing shorter is ever a target. */
export const shortestTargetTime = 100;

/** A few milliseconds can round back to the same time. */
function offerOf(level: SkillTag, current: number, suggested: number | null): TargetTimeOffer | null {
  return suggested === null || suggested < shortestTargetTime || suggested >= current ? null : { level, targetTime: suggested };
}
