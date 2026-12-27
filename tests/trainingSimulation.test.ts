import { describe, expect, it } from 'vitest';
import trainingFile from '../scenarios/training.json';
import {
  fixedTrainee,
  trainees,
  trainPerson,
  type SimulatedMove,
  type SimulatedSession,
  type TrainedPerson,
  type Trainee,
} from '../src/core/engine/trainingSimulation';
import { checkTraining, goesAround, isStuck, simulateTraining, summarize, swingsSince } from '../src/core/engine/trainingSummary';
import { holdMs } from '../src/ui/run/runView';
import { loadTraining, withValue } from './scenarios';
import { scenario } from './trainings';

const short = { weeks: 1, seed: 'test' };

function trainee(accuracy: number, pace: number, more: Partial<Trainee> = {}): Trainee {
  return { name: 'someone', accuracy: [accuracy, accuracy], pace: [pace, pace], daysTrained: 1, ...more };
}

function askedIn({ asked }: SimulatedSession): number {
  return asked.weakPoint + asked.recentMistakes + asked.warmUp;
}

function accuracyOf({ hits, ...session }: SimulatedSession): number {
  return hits / askedIn({ hits, ...session });
}

describe('a person who trains', () => {
  it('has the same weeks with the same seed, and others with another', () => {
    const weeks = trainPerson(scenario, trainees.skipper, short);
    expect(trainPerson(scenario, trainees.skipper, short)).toEqual(weeks);
    expect(trainPerson(scenario, trainees.skipper, { ...short, seed: 'other' })).not.toEqual(weeks);
  });

  it('that is always right and fast only rises, up to the last level', () => {
    const { sessions, moves } = trainPerson(scenario, trainee(1, 0.1), { weeks: 2, seed: 'test' });
    expect(moves.map(({ to }) => to)).toEqual(Array.from({ length: 26 }, (_, i) => i + 2));
    expect(sessions.at(-1)?.level).toBe(27);
    expect(sessions.every((session) => session.dueAfter === 0 && accuracyOf(session) === 1)).toBe(true);
  });

  it('that is always right but slower than the reference time never rises', () => {
    expect(trainPerson(scenario, trainee(1, 3), short).moves).toEqual([]);
  });

  it('is never faster than a hand, and waits for the feedback', () => {
    // By hand, each answer takes 0.5 s, and the pause is 0.5 s after a hit and 2.2 s after a mistake.
    // Answer 601 comes at 600.5 s, and answer 224 at 602.6 s: the first ones after 600 s.
    const { sessions: right } = trainPerson(scenario, trainee(1, 0), short);
    expect(right.map(askedIn)).toEqual(Array.from({ length: 7 }, () => 601));
    const { sessions: wrong } = trainPerson(scenario, trainee(0, 0), short);
    expect(wrong.map(askedIn)).toEqual(Array.from({ length: 7 }, () => 224));
    expect(holdMs).toMatchObject({ hit: 500, miss: 2200 });
  });

  it('comes back late to a review by the days it did not train', () => {
    // Always wrong, so there is one review, due on the day after each session, and one mistake ends it.
    const { sessions } = trainPerson(scenario, trainee(0, 1, { daysTrained: 0.5 }), { weeks: 6, seed: 'test' });
    const gaps = sessions.slice(1).map(({ day }, i) => day - (sessions[i]?.day ?? 0) - 1);
    expect(Math.max(...gaps)).toBeGreaterThan(0);
    expect(sessions.flatMap(({ lateness }) => lateness)).toEqual(gaps);
    // What is due tomorrow is not due yet.
    expect(sessions.every(({ dueAfter, oldestLate }) => dueAfter === 0 && oldestLate === 0)).toBe(true);
  });

  it('tells the reviews from the mistakes of the session', () => {
    // Always wrong: a review can only come before the first mistake of the day, and never on the first day.
    const { sessions } = trainPerson(scenario, trainee(0, 1), { weeks: 4, seed: 'test' });
    const reviews = sessions.map(({ askedFromReviews }) => askedFromReviews);
    expect(reviews[0]).toBe(0);
    expect(Math.max(...reviews)).toBe(1);
    expect(sessions.every(({ asked }) => asked.recentMistakes > 1)).toBe(true);
  });

  it('trains on the days it says', () => {
    const { sessions } = trainPerson(scenario, trainee(1, 9, { daysTrained: 0.4 }), { weeks: 100, seed: 'test' });
    expect(sessions.length / 700).toBeGreaterThan(0.35);
    expect(sessions.length / 700).toBeLessThan(0.45);
  });

  it('gets better with practice, and loses it with the days', () => {
    const practice = { accuracy: [1, 1], pace: [1, 1], halfAt: 200, forgets: 0 } as const;
    const accuracies = (more: Partial<Trainee>) =>
      trainPerson(scenario, trainee(0, 1, more), { weeks: 2, seed: 'test' }).sessions.map(accuracyOf);
    const learning = accuracies({ practice });
    expect(learning[0]).toBeLessThan(0.5);
    expect(learning.at(-1)).toBeGreaterThan(0.8);
    // Who forgets everything each night starts every day as the first.
    expect(Math.max(...accuracies({ practice: { ...practice, forgets: 1 } }))).toBeLessThan(0.5);
    expect(Math.max(...accuracies({}))).toBe(0);
  });

  it('answers faster with practice', () => {
    const practice = { accuracy: [1, 1], pace: [0.5, 0.5], halfAt: 50, forgets: 0 } as const;
    const { sessions } = trainPerson(scenario, trainee(1, 3, { practice }), short);
    expect(askedIn(sessions.at(-1) as SimulatedSession)).toBeGreaterThan(1.5 * askedIn(sessions[0] as SimulatedSession));
  });

  it('gets a shorter target time only when it takes the offers', () => {
    const perfect = trainee(1, 0.1, { startsAt: 'mul_2d_2d' });
    expect(trainPerson(scenario, perfect, short).targetShare).toBe(1);
    // Once a session, 10% less: 0.9 seven times.
    expect(trainPerson(scenario, perfect, { ...short, acceptsOffers: true }).targetShare).toBeCloseTo(0.9 ** 7, 3);
  });

  it('follows the scenario it receives', () => {
    const noWarmUp = loadTraining(withValue(trainingFile, ['mix', 'warmUp'], 0));
    const { sessions } = trainPerson(noWarmUp, trainees.steady, short);
    expect(sessions.every(({ asked }) => asked.warmUp === 0)).toBe(true);
  });
});

function person(levels: readonly number[], moves: readonly SimulatedMove[] = [], more: Partial<SimulatedSession> = {}): TrainedPerson {
  const asked = { weakPoint: 7, recentMistakes: 2, warmUp: 1 };
  const rest = { asked, askedFromReviews: 1, hits: 9, dueAfter: 0, oldestLate: 0, lateness: [], ...more };
  return { sessions: levels.map((level, day) => ({ day, level, ...rest })), moves: [...moves], targetShare: 1 };
}

function move(day: number, direction: SimulatedMove['direction'], to: number): SimulatedMove {
  return { day, direction, to };
}

/** Two weeks, so the second half starts on day 7. */
const flat = (level: number) => Array.from({ length: 14 }, () => level);
const swinging = [move(1, 'up', 2), move(8, 'down', 1), move(9, 'up', 2), move(10, 'down', 1)];

describe('the measures', () => {
  it('count a swing when a rise comes right after a fall', () => {
    expect(swingsSince(swinging, 0)).toBe(1);
    expect(swingsSince(swinging, 9)).toBe(1);
    expect(swingsSince(swinging, 10)).toBe(0);
    expect(swingsSince([move(1, 'up', 2), move(2, 'up', 3), move(3, 'down', 2)], 0)).toBe(0);
  });

  it('say who goes around: with swings, and without going anywhere', () => {
    expect(goesAround(person(flat(2), swinging), 2)).toBe(true);
    expect(goesAround(person(flat(2)), 2)).toBe(false);
    expect(goesAround(person([...flat(2).slice(1), 3], swinging), 2)).toBe(true);
    expect(goesAround(person([...flat(2).slice(1), 4], swinging), 2)).toBe(false);
  });

  it('say who is stuck: below a level already reached, and not rising', () => {
    const fell = [move(2, 'up', 3), move(3, 'down', 2)];
    const month = [...flat(2), ...flat(2)];
    expect(isStuck(person(month, fell), 4)).toBe(true);
    expect(isStuck(person(month, [...fell, move(20, 'up', 3), move(21, 'down', 2)]), 4)).toBe(false);
    expect(isStuck(person(month), 4)).toBe(false);
  });

  it('put people together', () => {
    const people = [
      person(flat(2), [move(4, 'up', 2)], { dueAfter: 3, oldestLate: 2, lateness: [1] }),
      person(flat(1)),
      person(flat(3), [move(0, 'up', 2), move(6, 'up', 3)]),
    ];
    expect(summarize('someone', people, { levels: 4, weeks: 2 })).toEqual({
      name: 'someone',
      finalLevel: { low: 1, median: 2, high: 3 },
      highestLevel: { low: 1, median: 2, high: 3 },
      targetShare: { low: 1, median: 1, high: 1 },
      accuracy: 0.9,
      questionsPerSession: 10,
      swingsPerWeek: 0,
      goingAround: 0,
      stuck: 0,
      asked: { weakPoint: 0.7, recentMistakes: 0.2, warmUp: 0.1 },
      askedFromReviews: 0.1,
      dueAfter: { low: 0, median: 0, high: 3, max: 3 },
      dueByWeek: [0, 0],
      oldestLate: { low: 0, median: 0, high: 2, max: 2 },
      lateness: { low: 1, median: 1, high: 1 },
      reached: [
        { share: 1, medianDay: 1 },
        { share: 2 / 3, medianDay: 5 },
        { share: 1 / 3, medianDay: null },
        { share: 0, medianDay: null },
      ],
    });
  });

  it('count from the first day the levels below the one where the person starts', () => {
    const [first, second, third] = summarize('someone', [person(flat(1), [move(3, 'down', 1)])], { levels: 3, weeks: 2 }).reached;
    expect([first?.medianDay, second?.medianDay, third?.medianDay]).toEqual([1, 1, null]);
  });
});

describe('scenarios/training.json', () => {
  const few = { people: 6, weeks: 8, seed: 'test' };
  const learner = simulateTraining(scenario, trainees.learner, few);
  const guesser = simulateTraining(scenario, trainees.guesser, few);

  it('takes up who improves, without going around, and leaves down who guesses', () => {
    expect(checkTraining({ learner, guesser, everyone: [learner] })).toEqual({
      learnerRises: true,
      guesserStays: true,
      nobodyGoesAround: true,
      reviewsKeepUp: true,
    });
  });

  it('never lets who types anything leave the first level', () => {
    expect(simulateTraining(scenario, trainees.instant, { ...few, people: 2 }).highestLevel.high).toBe(1);
  });

  it('keeps few reviews waiting, and none for long, at 90% right', () => {
    const { dueAfter, oldestLate } = simulateTraining(scenario, fixedTrainee(0.9), few);
    expect(dueAfter.median).toBeGreaterThan(0);
    expect(dueAfter.median).toBeLessThanOrEqual(13);
    expect(oldestLate.high).toBeLessThanOrEqual(7);
  });

  it('fails the checks of rules that break them', () => {
    const easy = loadTraining(withValue(trainingFile, ['mastery'], {
      window: 20, up: { hitsInTime: 10 }, down: { hitsBelow: 5 }, mastered: { from: 0.9, targetTimeCut: 0.1 },
    }));
    const lucky = simulateTraining(easy, trainees.guesser, few);
    const neglected = loadTraining(withValue(trainingFile, ['mix', 'recentMistakes'], 0));
    const late = simulateTraining(neglected, trainees.steady, few);
    expect(checkTraining({ learner, guesser: lucky, everyone: [guesser, late] })).toEqual({
      learnerRises: false,
      guesserStays: false,
      nobodyGoesAround: false,
      reviewsKeepUp: false,
    });
  });
});
