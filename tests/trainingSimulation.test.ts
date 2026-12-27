import { describe, expect, it } from 'vitest';
import trainingFile from '../scenarios/training.json';
import { createRandom } from '../src/core/engine/random';
import {
  drawSpread,
  fixedTrainee,
  trainees,
  trainPerson,
  type SimulatedMove,
  type SimulatedSession,
  type TestTimes,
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

  it('takes no shorter time on the way up, so taking the offers changes nothing there', () => {
    const weeks = (acceptsOffers: boolean) => trainPerson(scenario, trainees.rusher, { weeks: 3, seed: 'test', acceptsOffers });
    expect(weeks(true)).toEqual(weeks(false));
    expect(weeks(true).moves.filter(({ direction }) => direction === 'down').length).toBeGreaterThan(3);
  });

  it('follows the scenario it receives', () => {
    const noWarmUp = loadTraining(withValue(trainingFile, ['mix', 'warmUp'], 0));
    const { sessions } = trainPerson(noWarmUp, trainees.steady, short);
    expect(sessions.every(({ asked }) => asked.warmUp === 0)).toBe(true);
  });
});

describe('the invented numbers', () => {
  // The tables of docs/adr/0021 depend on each one: when one changes, measure again.
  it('are the ones of the decision', () => {
    const practice = { accuracy: [0.98, 0.93], pace: [0.5, 0.8], halfAt: 100, forgets: 0.02 };
    expect(trainees).toEqual({
      instant: { name: 'instant', accuracy: [0.06, 0.01], pace: [0.05, 0.05], daysTrained: 1 },
      guesser: { name: 'guesser', accuracy: [0.75, 0.45], pace: [0.3, 0.5], daysTrained: 1 },
      rusher: { name: 'rusher', accuracy: [0.9, 0.7], pace: [0.4, 0.6], daysTrained: 1 },
      steady: { name: 'steady', accuracy: [0.93, 0.83], pace: [0.6, 0.9], daysTrained: 1 },
      careful: { name: 'careful', accuracy: [0.95, 0.85], pace: [0.9, 1.3], daysTrained: 1 },
      learner: { name: 'learner', accuracy: [0.9, 0.6], pace: [1.1, 1.8], practice, daysTrained: 1 },
      skipper: { name: 'skipper', accuracy: [0.9, 0.6], pace: [1.1, 1.8], practice, daysTrained: 0.4 },
    });
    expect(fixedTrainee(0.8)).toEqual({
      name: '80% at 0.70', accuracy: [0.8, 0.8], pace: [0.7, 0.7], startsAt: 'add_carry_2d', daysTrained: 1,
    });
  });

  it('spread the time in a triangle, with 3% of lapses', () => {
    const random = createRandom('spread');
    const drawn = Array.from({ length: 100_000 }, () => drawSpread(random));
    const share = (from: number, to: number) => drawn.filter((value) => value >= from && value < to).length / drawn.length;
    // By hand: the triangle has 3/4 within a quarter of the mean, and uniform times would have half.
    expect(share(0.75, 1.25)).toBeCloseTo(0.97 * 0.75 + 0.03 * 0.03125, 2);
    // A lapse passes 1.5 when the time before it passes 0.75: 7 in 8.
    expect(share(1.5, 3)).toBeCloseTo(0.03 * 0.875, 2);
    expect(share(1.5, 3)).toBeGreaterThan(0.02);
    expect(share(0.5, 3)).toBe(1);
  });
});

describe('a placement test before the first Training', () => {
  const placed = (who: Trainee, testTimes: TestTimes) => trainPerson(scenario, who, { ...short, testTimes });

  it('starts in the first level with less than 4 right in 5, and in the last one if there is none', () => {
    const { sessions, targetShare } = placed(trainee(1, 0.1), 'reference');
    expect(sessions[0]?.level).toBe(27);
    expect(targetShare).toBe(1);
    expect(placed(trainee(0, 1, { startsAt: 'mul_2d_2d' }), 'spec').sessions[0]?.level).toBe(1);
  });

  it('gives 90% of the median time, or at least the reference, or nothing', () => {
    const quick = trainee(1, 0.5);
    expect(placed(quick, 'spec').targetShare).toBeGreaterThan(0.3);
    expect(placed(quick, 'spec').targetShare).toBeLessThan(0.6);
    expect(placed(quick, 'atLeastReference').targetShare).toBe(1);
    const slow = trainee(1, 2);
    expect(placed(slow, 'atLeastReference').targetShare).toBeGreaterThan(1.3);
    expect(placed(slow, 'atLeastReference')).toEqual(placed(slow, 'spec'));
    expect(placed(slow, 'reference').targetShare).toBe(1);
  });

  it('plays the test of the engine', () => {
    // Only the engine knows that no target time is under 100 ms: 1% of these answers would be 5 ms.
    const tiny = loadTraining(withValue(trainingFile, ['placement', 'targetTimeShare'], 0.01));
    const { targetShare } = trainPerson(tiny, trainee(1, 0), { ...short, weeks: 0, testTimes: 'spec' });
    expect(targetShare).toBe(100 / 25_000);
  });

  it('sends its mistakes to the reviews of the next day', () => {
    // Always wrong, so a review that ends in the first Training can only come from the test.
    const late = trainee(0, 1, { daysTrained: 0.2 });
    const [first] = placed(late, 'spec').sessions;
    expect(first?.day).toBeGreaterThan(1);
    expect(first?.lateness).toEqual([(first?.day ?? 0) - 1]);
    expect(trainPerson(scenario, late, short).sessions[0]?.lateness).toEqual([]);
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

  it('say who goes around: enough swings for the questions, and without going anywhere', () => {
    const two = { levels: 5, weeks: 2 };
    expect(goesAround(person(flat(2), swinging), two)).toBe(true);
    expect(goesAround(person(flat(2)), two)).toBe(false);
    expect(goesAround(person([...flat(2).slice(1), 3], swinging), two)).toBe(true);
    expect(goesAround(person([...flat(2).slice(1), 4], swinging), two)).toBe(false);
    // One swing in the 7 days of the second half, with 497 questions and then with 504.
    const asking = (weakPoint: number) => person(flat(2), swinging, { asked: { weakPoint, recentMistakes: 0, warmUp: 0 } });
    expect(goesAround(asking(71), two)).toBe(true);
    expect(goesAround(asking(72), two)).toBe(false);
  });

  it('leave out of going around who was in the last level, even for part of a session', () => {
    expect(goesAround(person(flat(2), swinging), { levels: 2, weeks: 2 })).toBe(false);
    // There only in the first half.
    const early = [move(1, 'up', 5), move(2, 'down', 1), ...swinging];
    expect(goesAround(person(flat(1), early), { levels: 5, weeks: 2 })).toBe(true);
  });

  it('say who is stuck: below a level already reached, and not rising in two weeks', () => {
    const fell = [move(2, 'up', 3), move(3, 'down', 2)];
    const month = [...flat(2), ...flat(2)];
    const risingOn = (day: number) => isStuck(person(month, [...fell, move(day, 'up', 3), move(day, 'down', 2)]), 4);
    expect(isStuck(person(month, fell), 4)).toBe(true);
    expect(risingOn(13)).toBe(true);
    expect(risingOn(14)).toBe(false);
    expect(isStuck(person(month), 4)).toBe(false);
  });

  it('give the day of a level only when half of the people got there', () => {
    const dayOf2 = (there: number, others: number) => {
      const people = [...Array<TrainedPerson>(there).fill(person(flat(2), [move(4, 'up', 2)])), ...Array<TrainedPerson>(others).fill(person(flat(1)))];
      return summarize('someone', people, { levels: 2, weeks: 2 }).reached[1]?.medianDay;
    };
    expect(dayOf2(5, 5)).toBe(5);
    expect(dayOf2(9, 11)).toBeNull();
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
      swingsPerThousand: 0,
      levelRange: { low: 1, median: 1, high: 1 },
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

  it('count swings for each thousand questions of the second half', () => {
    const { swingsPerThousand, levelRange } = summarize('someone', [person(flat(1), swinging)], { levels: 5, weeks: 2 });
    // One swing in 7 sessions of 10 questions.
    expect(swingsPerThousand).toBeCloseTo(1000 / 70, 10);
    expect(levelRange.median).toBe(2);
  });

  it('count from the first day the levels below the one where the person starts', () => {
    const [first, second, third] = summarize('someone', [person(flat(1), [move(3, 'down', 1)])], { levels: 3, weeks: 2 }).reached;
    expect([first?.medianDay, second?.medianDay, third?.medianDay]).toEqual([1, 1, null]);
  });
});

describe('scenarios/training.json', () => {
  const few = { people: 6, weeks: 8, seed: 'test' };
  const learner = simulateTraining(scenario, trainees.learner, few);
  const skipper = simulateTraining(scenario, trainees.skipper, few);
  const guesser = simulateTraining(scenario, trainees.guesser, few);

  it('takes up who improves, without going around, and leaves down who guesses', () => {
    expect(checkTraining({ learner, improving: [learner, skipper], guesser, everyone: [learner] })).toEqual({
      learnerRises: true,
      guesserStays: true,
      improvingAdvance: true,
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
    expect(checkTraining({ learner, guesser: lucky, improving: [guesser], everyone: [late] })).toEqual({
      learnerRises: false,
      guesserStays: false,
      improvingAdvance: false,
      reviewsKeepUp: false,
    });
  });
});
