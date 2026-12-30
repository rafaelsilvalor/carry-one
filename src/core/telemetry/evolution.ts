import { countInTime } from '../engine/mastery';
import type { SkillTag } from '../engine/question';
import { dueReviews, travelDays } from '../engine/reviews';
import { median } from '../engine/runStats';
import { levelOf, type TrainingProgress } from '../engine/trainingProgress';
import type { TrainingRules } from '../scenario/format';
import type { Attempt } from './attempt';

/** How many weeks the screen shows. The last one ends today, so it is never empty for who plays today. */
export const shownWeeks = 12;

/** With fewer in a week, one slow answer would move the point too much. */
export const enoughAnswers = 5;

/** The gain of time compares these, together, with the rest of the shown ones. */
export const recentWeeks = 4;

/** With fewer levels to compare, one of them would speak for the whole person. */
const enoughLevels = 3;

/** The answers of a run of any kind, also of one that was left in the middle. */
export interface AnsweredRun {
  /** When it started, counted as in `Reviews`. */
  day: number;
  answers: readonly { attempt: Pick<Attempt, 'skillTag' | 'isCorrect' | 'latencyMs'> }[];
}

export interface LevelWeek {
  /** Every answer of the level in that week, the mistakes too. */
  answers: number;
  /** The median time of the right answers, in milliseconds. `null` without enough of them. */
  typicalMs: number | null;
  /** From 0 to 100, rounded down. `null` without enough answers. */
  percent: number | null;
}

export interface LevelEvolution {
  skill: SkillTag;
  /** 1 is the first level of the track. */
  number: number;
  /** What the Training says. A level can be mastered and also be where the person is, after falling back to it. */
  isMastered: boolean;
  isCurrent: boolean;
  /** Behind the current level because of the placement test, and never mastered in the Training. */
  passedTest: boolean;
  /** The personal one, in milliseconds. */
  targetMs: number;
  /** In how many days it comes back. 0 is today, or late. `null` out of the queue. */
  reviewIn: number | null;
  /** Of all time, so that a pause of months does not look like a level never played. */
  answered: number;
  /** Always `shownWeeks`, the oldest first. */
  weeks: readonly LevelWeek[];
  /** The last of `weeks` with enough answers, which the two numbers under it are of. */
  measuredIn: number | null;
  typicalMs: number | null;
  percent: number | null;
}

export interface Evolution {
  /** In the order of the track. */
  levels: readonly LevelEvolution[];
  mastered: number;
  /** What the current level asks to rise: right answers in time among the last `window`. */
  toRise: { inTime: number; needed: number; window: number };
  /** How much shorter the typical times became, in percent, and over how many levels. `null` when there is no gain to tell. */
  gain: { percent: number; levels: number } | null;
}

/** What the Training says about each level of the track. */
export type LevelStanding = Pick<LevelEvolution, 'skill' | 'isMastered' | 'isCurrent' | 'passedTest'>;

/** Who never trained is in no level yet, and `hasStarted` is false. */
export function standingsOf({ track }: TrainingRules, { level, mastered, targetTimes }: TrainingProgress, hasStarted = true): LevelStanding[] {
  const current = track.findIndex(({ skill }) => skill === level);
  return track.map(({ skill }, index) => {
    const isMastered = mastered.includes(skill);
    return {
      skill,
      isMastered,
      isCurrent: hasStarted && index === current,
      passedTest: !isMastered && index < current && targetTimes[skill] !== undefined,
    };
  });
}

/**
 * What the person sees about the levels. The mastery comes whole from `progress`, and the answers of any
 * run only give times and accuracy: docs/adr/0003. Without answers it says `null`, never zero.
 * The order of the runs does not matter.
 */
export function evolutionOf(rules: TrainingRules, progress: TrainingProgress, runs: readonly AnsweredRun[], today: number, hasStarted = true): Evolution {
  const answers = answersByLevel(runs, today);
  const due = new Set(dueReviews(progress.reviews, today, rules.reviews));
  const levels = standingsOf(rules, progress, hasStarted).map((standing, index): LevelEvolution => {
    const { skill } = standing;
    const own = answers.get(skill);
    const weeks = Array.from({ length: shownWeeks }, (_, week) => weekOf(own?.weeks[week] ?? []));
    const measuredIn = weeks.findLastIndex(({ percent }) => percent !== null);
    const review = progress.reviews.queue.find(({ skillTag }) => skillTag === skill);
    return {
      ...standing,
      number: index + 1,
      targetMs: progress.targetTimes[skill] ?? levelOf(rules, skill).refMs,
      reviewIn: review === undefined ? null : due.has(skill) ? 0 : review.dueOn - today,
      answered: own?.count ?? 0,
      weeks,
      measuredIn: measuredIn === -1 ? null : measuredIn,
      typicalMs: weeks[measuredIn]?.typicalMs ?? null,
      percent: weeks[measuredIn]?.percent ?? null,
    };
  });
  const { level, counting, targetTimes } = progress;
  return {
    levels,
    mastered: levels.filter(({ isMastered }) => isMastered).length,
    toRise: {
      inTime: countInTime(counting, targetTimes[level] ?? levelOf(rules, level).refMs),
      needed: rules.mastery.up.hitsInTime,
      window: rules.mastery.window,
    },
    gain: gainOf(levels.map(({ skill }) => answers.get(skill)?.weeks ?? [])),
  };
}

type Answer = AnsweredRun['answers'][number]['attempt'];

interface LevelAnswers {
  count: number;
  /** By week, the oldest first. */
  weeks: Answer[][];
}

function answersByLevel(runs: readonly AnsweredRun[], today: number): Map<SkillTag, LevelAnswers> {
  const levels = new Map<SkillTag, LevelAnswers>();
  for (const { day, answers } of runs) {
    const week = weekIn(day, today);
    for (const { attempt } of answers) {
      let own = levels.get(attempt.skillTag);
      if (own === undefined) levels.set(attempt.skillTag, (own = { count: 0, weeks: Array.from({ length: shownWeeks }, () => []) }));
      own.count += 1;
      if (week !== null) own.weeks[week]?.push(attempt);
    }
  }
  return levels;
}

/** `null` when it is older than what is shown, or from a clock that was ahead. A trip can bring a day from tomorrow. */
function weekIn(day: number, today: number): number | null {
  if (day > today + travelDays) return null;
  const week = shownWeeks - 1 - Math.floor(Math.max(0, today - day) / 7);
  return week < 0 ? null : week;
}

/** Also of more than one week. */
function weekOf(answers: readonly Answer[]): LevelWeek {
  const hits = answers.filter(({ isCorrect }) => isCorrect);
  return {
    answers: answers.length,
    typicalMs: hits.length < enoughAnswers ? null : median(hits.map(({ latencyMs }) => latencyMs)),
    percent: answers.length < enoughAnswers ? null : Math.floor((hits.length * 100) / answers.length),
  };
}

/** Each level against itself, so moving to harder ones does not look like getting slower. */
function gainOf(levels: readonly (readonly Answer[][])[]): Evolution['gain'] {
  const ratios = levels.flatMap((weeks) => {
    // Whole periods: who moves up leaves few answers a week in the levels behind.
    const now = weekOf(weeks.slice(-recentWeeks).flat()).typicalMs;
    const before = weekOf(weeks.slice(0, -recentWeeks).flat()).typicalMs;
    return now === null || before === null || before === 0 ? [] : [now / before];
  });
  const ratio = median(ratios);
  if (ratio === null || ratios.length < enoughLevels) return null;
  // Without the noise of the division, which would take a point from an exact 44%.
  const percent = Math.floor(Number((100 - ratio * 100).toFixed(6)));
  return percent < 1 ? null : { percent, levels: ratios.length };
}
