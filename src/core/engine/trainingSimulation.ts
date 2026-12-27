import type { TrainingScenario } from '../scenario/loadScenario';
import { answerPlacement, startPlacement, type Placement } from './placement';
import type { SkillTag } from './question';
import { createRandom, type Random } from './random';
import { dueReviews, noReviews, recordAnswer, type Reviews } from './reviews';
import {
  balanced,
  careful,
  chance,
  guesser,
  instant,
  rusher,
  valueAt,
  type FirstToLast,
  type Player,
} from './simulation';
import { answerTraining, leaveTraining, startTraining, type EndedTraining, type Training } from './training';
import { acceptOffer, levelOf, startOfTrack, type TrainingProgress } from './trainingProgress';
import type { MixPart } from './trainingQuestion';

/** Where practice leads, and how fast. It is of each level: practising one does not help another. */
export interface Practice {
  accuracy: FirstToLast;
  pace: FirstToLast;
  /** After this many answers of a level, half of the way is done. After three times as many, three quarters. */
  halfAt: number;
  /** The part of the practice that each day takes away, from 0 to 1. */
  forgets: number;
}

/**
 * A made-up person who trains for weeks. `accuracy` and `pace` go in a straight line from the first
 * level of the track to the last, and are the ones before any practice.
 */
export interface Trainee extends Player {
  /** Without it, the person never changes. */
  practice?: Practice;
  /** The chance of training on each day, from 0 to 1. */
  daysTrained: number;
  /** The first level of the track unless told otherwise. */
  startsAt?: SkillTag;
}

const everyDay = { daysTrained: 1 };
/** Half of the way in 100 answers is a guess: nobody has measured it. */
const practice: Practice = { accuracy: [0.98, 0.93], pace: [0.5, 0.8], halfAt: 100, forgets: 0.02 };
const learner: Trainee = { name: 'learner', accuracy: [0.9, 0.6], pace: [1.1, 1.8], practice, ...everyDay };
const skipper: Trainee = { ...learner, name: 'skipper', daysTrained: 0.4 };

/** Those of the Climb do not change with practice, so what happens to them comes from the rules and from luck. */
export const trainees = {
  instant: { ...instant, ...everyDay },
  guesser: { ...guesser, ...everyDay },
  rusher: { ...rusher, ...everyDay },
  steady: { ...balanced, name: 'steady', ...everyDay },
  careful: { ...careful, ...everyDay },
  learner,
  skipper,
} satisfies Record<string, Trainee>;

/** The same chance of a hit and the same pace in every level, to see one rule at a time. */
export function fixedTrainee(accuracy: number, pace = 0.7): Trainee {
  const name = `${Math.round(accuracy * 100)}% at ${pace.toFixed(2)}`;
  return { name, accuracy: [accuracy, accuracy], pace: [pace, pace], startsAt: 'add_carry_2d', ...everyDay };
}

/** How long the feedback stays on the screen of the Climb. The Training has no screen yet, and here it counts in the ten minutes. */
const pauseMs = { hit: 500, mistake: 2200 };
/** To read, think and type, however easy the question is. */
const fastestMs = 500;
/** Now and then the mind wanders, and the answer takes twice as long. */
const lapse = { chance: 0.03, times: 2 };

export interface TrainingSimulationOptions {
  weeks: number;
  /** The same seed gives the same people. */
  seed: string;
  /** Takes every shorter target time that is offered. Otherwise takes none. */
  acceptsOffers?: boolean;
  /** Takes the placement test before the first Training, and `startsAt` is left out. Without it, there is no test. */
  testTimes?: TestTimes;
}

/**
 * The target time that a level passed in the placement test gets. `spec` is the approved part of the
 * median time of the hits, `atLeastReference` is the same but never under the reference time, and
 * `reference` gives none of its own.
 */
export type TestTimes = 'spec' | 'atLeastReference' | 'reference';

export interface SimulatedSession {
  /** 0 is the first day. */
  day: number;
  /** Where the person ends. 1 is the first level of the track. */
  level: number;
  asked: Record<MixPart, number>;
  /** The questions of `recentMistakes` that came from a review, and not from a mistake of the session. */
  askedFromReviews: number;
  hits: number;
  /** Reviews due that were still waiting at the end. */
  dueAfter: number;
  /** How many days late is the one that waits the longest, or 0. */
  oldestLate: number;
  /** For each review that ended in the session, passed or missed, the days after the one it was due on. */
  lateness: number[];
}

export interface SimulatedMove {
  day: number;
  direction: 'up' | 'down';
  /** 1 is the first level of the track. */
  to: number;
}

/** What happened to one person. */
export interface TrainedPerson {
  sessions: SimulatedSession[];
  moves: SimulatedMove[];
  /** The target time of the level where the person ends, where 1 is the reference time. */
  targetShare: number;
}

/** Weeks of daily Training of one person. Two trainees with the same seed have the same luck. */
export function trainPerson(
  scenario: TrainingScenario,
  trainee: Trainee,
  { weeks, seed, acceptsOffers = false, testTimes }: TrainingSimulationOptions,
): TrainedPerson {
  const calendar = createRandom(`calendar:${seed}`);
  const practised = new Map<SkillTag, number>();
  const sessions: SimulatedSession[] = [];
  const moves: SimulatedMove[] = [];
  const start = startOfTrack(scenario);
  let progress =
    testTimes === undefined
      ? { ...start, level: trainee.startsAt ?? start.level }
      : takePlacement(scenario, trainee, { seed, practised, testTimes });

  for (let day = 0; day < weeks * 7; day += 1) {
    if (day > 0) forget(practised, trainee.practice?.forgets ?? 0);
    if (chance(calendar) >= trainee.daysTrained) continue;
    const { run, session } = playSession(scenario, trainee, { day, seed: `${seed}-${day}`, progress, practised });
    sessions.push(session);
    moves.push(...run.moves.map(({ direction, to }) => ({ day, direction, to: levelOf(scenario, to).index + 1 })));
    progress = acceptsOffers ? run.result.offers.reduce(acceptOffer, run.progress) : run.progress;
  }
  const { refMs } = levelOf(scenario, progress.level);
  return { sessions, moves, targetShare: (progress.targetTimes[progress.level] ?? refMs) / refMs };
}

interface PlacementStart {
  seed: string;
  practised: Map<SkillTag, number>;
  testTimes: TestTimes;
}

/** Plays the placement test of the engine. Only `spec` keeps the target times that it gives. */
function takePlacement(scenario: TrainingScenario, trainee: Trainee, { seed, practised, testTimes }: PlacementStart): TrainingProgress {
  const random = createRandom(`placement:${seed}`);
  let run: Placement = startPlacement(scenario, seed);
  let reviews = noReviews;
  while (run.state === 'playing') {
    const { skillTag, answerSpec } = run.question;
    const { isHit, latencyMs } = respond(scenario, trainee, skillTag, practised.get(skillTag) ?? 0, random);
    practised.set(skillTag, (practised.get(skillTag) ?? 0) + 1);
    reviews = recordAnswer(reviews, { skillTag, isCorrect: isHit }, { today: 0, inTraining: false, rules: scenario.reviews });
    const typed = String(answerSpec.value + (isHit ? 0 : 1));
    run = answerPlacement(run, { typed, latencyMs, firstKeyMs: latencyMs, inputSource: 'physical_keyboard' });
  }
  const targetTimes: Partial<Record<SkillTag, number>> = {};
  for (const { skill, refMs } of scenario.track) {
    const own = run.targetTimes[skill];
    if (own === undefined || testTimes === 'reference') continue;
    targetTimes[skill] = testTimes === 'spec' ? own : Math.max(refMs, own);
  }
  return { ...startOfTrack(scenario), level: run.level, targetTimes, reviews };
}

interface SessionStart {
  day: number;
  seed: string;
  progress: TrainingProgress;
  /** What is left of the answers given in each level. It changes along the session. */
  practised: Map<SkillTag, number>;
}

function playSession(
  scenario: TrainingScenario,
  trainee: Trainee,
  { day, seed, progress, practised }: SessionStart,
): { run: EndedTraining; session: SimulatedSession } {
  const random = createRandom(`trainee:${seed}`);
  const asked: SimulatedSession['asked'] = { weakPoint: 0, recentMistakes: 0, warmUp: 0 };
  const missed = new Set<SkillTag>();
  const lateness: number[] = [];
  let askedFromReviews = 0;
  let elapsedMs = 0;
  let run: Training = startTraining(scenario, { seed, today: day, progress });
  while (run.state === 'playing') {
    const { part, question } = run;
    const { skillTag } = question;
    const { isHit, latencyMs } = respond(scenario, trainee, skillTag, practised.get(skillTag) ?? 0, random);
    asked[part] += 1;
    if (part === 'recentMistakes' && !missed.has(skillTag)) askedFromReviews += 1;
    if (!isHit) missed.add(skillTag);
    practised.set(skillTag, (practised.get(skillTag) ?? 0) + 1);
    elapsedMs += latencyMs;
    const typed = String(question.answerSpec.value + (isHit ? 0 : 1));
    const { reviews } = run.progress;
    run = answerTraining(run, { typed, latencyMs, firstKeyMs: latencyMs, inputSource: 'physical_keyboard', elapsedMs });
    elapsedMs += isHit ? pauseMs.hit : pauseMs.mistake;
    const late = endedLate(reviews, run.progress.reviews, skillTag, day);
    if (late !== null) lateness.push(late);
  }
  const ended = leaveTraining(run);
  const { reviews, level } = ended.progress;
  const dueOn = reviews.queue.map((review) => review.dueOn).filter((due) => due <= day);
  const session: SimulatedSession = {
    day,
    level: levelOf(scenario, level).index + 1,
    asked,
    askedFromReviews,
    hits: ended.result.hits,
    dueAfter: dueReviews(reviews, day, scenario.reviews).length,
    oldestLate: day - Math.min(day, ...dueOn),
    lateness,
  };
  return { run: ended, session };
}

/** Four draws every time, so a hit or a level never changes the luck of the next answer. */
function respond(scenario: TrainingScenario, trainee: Trainee, skill: SkillTag, answered: number, random: Random) {
  const { index, refMs } = levelOf(scenario, skill);
  const at = (values: FirstToLast) => valueAt(values, index + 1, scenario.track.length);
  const { practice: goal } = trainee;
  const learned = goal === undefined ? 0 : answered / (answered + goal.halfAt);
  const now = (from: FirstToLast, to: FirstToLast | undefined) =>
    at(from) + (to === undefined ? 0 : (at(to) - at(from)) * learned);
  const isHit = chance(random) < now(trainee.accuracy, goal?.accuracy);
  const latencyMs = Math.max(fastestMs, Math.round(refMs * now(trainee.pace, goal?.pace) * drawSpread(random)));
  return { isHit, latencyMs };
}

/**
 * How long an answer takes, where 1 is the mean without lapses. As in the Climb, from half of it to one
 * and a half, in the shape of a triangle: the mean is the most common, and the ends almost never happen.
 */
export function drawSpread(random: Random): number {
  const spread = 0.5 + (chance(random) + chance(random)) / 2;
  return chance(random) < lapse.chance ? spread * lapse.times : spread;
}

function forget(practised: Map<SkillTag, number>, part: number): void {
  for (const [skill, answered] of practised) practised.set(skill, answered * (1 - part));
}

/** The days a review waited, if the answer ended it: passed or missed, it gets another date or leaves. */
function endedLate(before: Reviews, after: Reviews, skill: SkillTag, day: number): number | null {
  const due = before.queue.find(({ skillTag }) => skillTag === skill);
  if (due === undefined || due.dueOn > day) return null;
  const now = after.queue.find(({ skillTag }) => skillTag === skill);
  return now?.dueOn === due.dueOn ? null : day - due.dueOn;
}
