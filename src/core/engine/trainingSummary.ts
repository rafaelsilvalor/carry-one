import type { TrainingScenario } from '../scenario/loadScenario';
import type { MixPart } from './trainingQuestion';
import { trainPerson, type SimulatedMove, type TrainedPerson, type Trainee, type TrainingSimulationOptions } from './trainingSimulation';

/** Of every 10 values, about 1 is below `low`, 5 are up to `median`, and 1 is above `high`. */
export interface Spread {
  low: number;
  median: number;
  high: number;
}

export interface TrainingSummary {
  name: string;
  /** Where people are at the end. 1 is the first level of the track. */
  finalLevel: Spread;
  highestLevel: Spread;
  /** As in `TrainedPerson`. */
  targetShare: Spread;
  /** From 0 to 1, over every answer. */
  accuracy: number;
  questionsPerSession: number;
  /** For each thousand questions of the second half of the time, over everyone. */
  swingsPerThousand: number;
  /** How many levels the person was in during the second half of the time. */
  levelRange: Spread;
  /** The share of people of `goesAround`. */
  goingAround: number;
  /** The share of people of `isStuck`. */
  stuck: number;
  /** The part of the questions of each kind, from 0 to 1. */
  asked: Record<MixPart, number>;
  /** The part of the questions that came from a review that was due. It is inside `asked.recentMistakes`. */
  askedFromReviews: number;
  /** Over every session. */
  dueAfter: Spread & { max: number };
  /** The median of `dueAfter` in each week, to see if it keeps growing. */
  dueByWeek: number[];
  oldestLate: Spread & { max: number };
  /** Over every review that ended, and so without those still waiting. */
  lateness: Spread;
  /** For each level of the track, the share of people who got there, and the day when half of them had. 1 is the first. */
  reached: { share: number; medianDay: number | null }[];
}

export function simulateTraining(
  scenario: TrainingScenario,
  trainee: Trainee,
  { people, seed, ...options }: TrainingSimulationOptions & { people: number },
): TrainingSummary {
  const trained = Array.from({ length: people }, (_, i) => trainPerson(scenario, trainee, { ...options, seed: `${seed}-${i}` }));
  return summarize(trainee.name, trained, { levels: scenario.track.length, weeks: options.weeks });
}

interface Compared {
  learner: TrainingSummary;
  /** Everyone who gets better with practice. */
  improving: readonly TrainingSummary[];
  guesser: TrainingSummary;
  everyone: readonly TrainingSummary[];
}

export interface TrainingChecks {
  /** 9 in 10 of those who improve end above the highest level that 9 in 10 of those who guess ever saw. */
  learnerRises: boolean;
  /** 9 in 10 of those who guess end in the first five levels. */
  guesserStays: boolean;
  /** Of each kind of person who improves, at most 2 in 100 go around. */
  improvingAdvance: boolean;
  /** In 9 of 10 sessions of each kind of person, no review is left more than a week late. */
  reviewsKeepUp: boolean;
}

export function checkTraining({ learner, improving, guesser, everyone }: Compared): TrainingChecks {
  return {
    learnerRises: learner.finalLevel.low > guesser.highestLevel.high,
    guesserStays: guesser.finalLevel.high <= 5,
    improvingAdvance: improving.every(({ goingAround }) => goingAround <= 0.02),
    reviewsKeepUp: everyone.every(({ oldestLate }) => oldestLate.high <= 7),
  };
}

interface Period {
  levels: number;
  weeks: number;
}

export function summarize(name: string, people: readonly TrainedPerson[], { levels, weeks }: Period): TrainingSummary {
  const sessions = people.flatMap((person) => person.sessions);
  const count = (part: MixPart) => sum(sessions.map(({ asked }) => asked[part]));
  const parts = { weakPoint: count('weakPoint'), recentMistakes: count('recentMistakes'), warmUp: count('warmUp') };
  const questions = parts.weakPoint + parts.recentMistakes + parts.warmUp;
  const half = weeks * 3.5;
  const share = (isOne: (person: TrainedPerson) => boolean) => people.filter(isOne).length / people.length;
  const dueAfter = sessions.map((session) => session.dueAfter);
  const oldestLate = sessions.map((session) => session.oldestLate);
  return {
    name,
    finalLevel: spreadOf(people.map((person) => person.sessions.at(-1)?.level ?? 1)),
    highestLevel: spreadOf(people.map(highestOf)),
    targetShare: spreadOf(people.map((person) => person.targetShare)),
    accuracy: sum(sessions.map(({ hits }) => hits)) / questions,
    questionsPerSession: questions / sessions.length,
    swingsPerThousand:
      (sum(people.map(({ moves }) => swingsSince(moves, half))) / sum(people.map((person) => questionsSince(person, half)))) * 1000,
    levelRange: spreadOf(people.map((person) => levelsSince(person, half).size)),
    goingAround: share((person) => goesAround(person, { levels, weeks })),
    stuck: share((person) => isStuck(person, weeks)),
    asked: {
      weakPoint: parts.weakPoint / questions,
      recentMistakes: parts.recentMistakes / questions,
      warmUp: parts.warmUp / questions,
    },
    askedFromReviews: sum(sessions.map((session) => session.askedFromReviews)) / questions,
    dueAfter: { ...spreadOf(dueAfter), max: maxOf(dueAfter) },
    dueByWeek: Array.from({ length: weeks }, (_, week) => {
      const ofWeek = sessions.filter(({ day }) => Math.floor(day / 7) === week);
      return spreadOf(ofWeek.map((session) => session.dueAfter)).median;
    }),
    oldestLate: { ...spreadOf(oldestLate), max: maxOf(oldestLate) },
    lateness: spreadOf(sessions.flatMap(({ lateness }) => lateness)),
    reached: Array.from({ length: levels }, (_, i) => {
      const days = people.map((person) => firstDayAt(person, i + 1));
      const middle = spreadOf(days).median;
      return { share: days.filter(Number.isFinite).length / people.length, medianDay: Number.isFinite(middle) ? middle : null };
    }),
  };
}

/** How many times the person fell a level and then rose again, counted on the day of the rise. */
export function swingsSince(moves: readonly SimulatedMove[], since: number): number {
  return moves.filter(({ day, direction }, i) => day >= since && direction === 'up' && moves[i - 1]?.direction === 'down').length;
}

/** Who trains every day at the pace of most people gives about 500 questions a week. */
const questionsPerSwing = 500;

function questionsSince({ sessions }: TrainedPerson, since: number): number {
  return sum(sessions.filter(({ day }) => day >= since).map(({ asked }) => asked.weakPoint + asked.recentMistakes + asked.warmUp));
}

/** Every level where the person was, even if left in the same session. */
function levelsSince({ sessions, moves }: TrainedPerson, since: number): Set<number> {
  const before = sessions.findLast(({ day }) => day < since);
  const later = [...sessions, ...moves.map(({ day, to }) => ({ day, level: to }))].filter(({ day }) => day >= since);
  return new Set([...(before === undefined ? [] : [before]), ...later].map(({ level }) => level));
}

/**
 * Up and down without going anywhere: in the second half of the time, at least one swing in every 500
 * questions, and an end at most one level above where that half began. Whoever was in the last level is
 * left out, because there is nowhere to go from there.
 */
export function goesAround(person: TrainedPerson, { levels, weeks }: Period): boolean {
  const { sessions, moves } = person;
  const half = weeks * 3.5;
  const before = sessions.findLast(({ day }) => day < half)?.level ?? 1;
  const end = sessions.at(-1)?.level ?? 1;
  if (levelsSince(person, half).has(levels)) return false;
  const swings = swingsSince(moves, half);
  return swings > 0 && swings * questionsPerSwing >= questionsSince(person, half) && end <= before + 1;
}

/** Below a level already reached, and without rising in the last two weeks. */
export function isStuck(person: TrainedPerson, weeks: number): boolean {
  const end = person.sessions.at(-1)?.level ?? 1;
  const roseLately = person.moves.some(({ day, direction }) => direction === 'up' && day >= weeks * 7 - 14);
  return end < highestOf(person) && !roseLately;
}

/** `Infinity` for who never got there. Who starts in the middle of the track had the first ones from the first day. */
function firstDayAt({ sessions, moves }: TrainedPerson, level: number): number {
  const [first] = sessions;
  const [move] = moves;
  const start = move === undefined ? (first?.level ?? 1) : move.to + (move.direction === 'up' ? -1 : 1);
  if (level <= start) return 1;
  const reached = moves.find(({ to }) => to >= level);
  return reached === undefined ? Infinity : reached.day + 1;
}

/** Counts a level left in the same session. */
function highestOf({ sessions, moves }: TrainedPerson): number {
  return Math.max(...sessions.map(({ level }) => level), ...moves.map(({ to }) => to));
}

/** Each one is a value of the list, or 0 when it is empty. */
function spreadOf(values: readonly number[]): Spread {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (part: number) => sorted[Math.max(0, Math.ceil(sorted.length * part) - 1)] ?? 0;
  return { low: at(0.1), median: at(0.5), high: at(0.9) };
}

// Not with Math.max(...values): there are too many sessions to be arguments.
function maxOf(values: readonly number[]): number {
  return values.reduce((most, value) => Math.max(most, value), 0);
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
