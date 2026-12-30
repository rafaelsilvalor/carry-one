import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import type { EndedClimb } from '../src/core/engine/climb';
import { engineVersion } from '../src/core/engine/questionList';
import type { SkillTag } from '../src/core/engine/question';
import { createRandom } from '../src/core/engine/random';
import { startOfTrack } from '../src/core/engine/trainingProgress';
import { enoughAnswers, evolutionOf, shownWeeks, type AnsweredRun } from '../src/core/telemetry/evolution';
import { recordsOf, shownRuns, type ScoredRun } from '../src/core/telemetry/records';
import { readEvolution } from '../src/storage/evolution';
import { saveRun } from '../src/storage/runs';
import { saveEntry } from '../src/storage/saveEntry';
import { readProgress, trainingEntry } from '../src/storage/training';
import { play } from './climbs';
import { load } from './scenarios';
import { at, giveMany, scenario, start, today, track } from './trainings';

const nobody = startOfTrack(scenario);
const [first, second, third, fourth] = track as [SkillTag, SkillTag, SkillTag, SkillTag, ...SkillTag[]];

/** `hits` right answers in `ms`, and then the mistakes. */
function run(day: number, skillTag: SkillTag, ms: number, hits = enoughAnswers, mistakes = 0): AnsweredRun {
  const answers = Array.from({ length: hits + mistakes }, (_, i) => ({ attempt: { skillTag, isCorrect: i < hits, latencyMs: ms } }));
  return { day, answers };
}

const of = (runs: readonly AnsweredRun[], progress = nobody) => evolutionOf(scenario, progress, runs, today);
const levelIn = (runs: readonly AnsweredRun[], skill = first) => {
  const level = of(runs).levels.find((one) => one.skill === skill);
  if (!level) throw new Error(`No level ${skill}`);
  return level;
};

describe('who has no answers yet', () => {
  it('sees every level, and no time or accuracy instead of a zero', () => {
    const { levels, mastered, gain, toRise } = of([]);
    expect(levels.map(({ skill }) => skill)).toEqual(track);
    expect(levels.map(({ number }) => number)).toEqual(track.map((_, index) => index + 1));
    for (const { typicalMs, percent, answered, weeks } of levels) {
      expect({ typicalMs, percent, answered }).toEqual({ typicalMs: null, percent: null, answered: 0 });
      expect(weeks).toEqual(Array(shownWeeks).fill({ answers: 0, typicalMs: null, percent: null }));
    }
    expect({ mastered, gain }).toEqual({ mastered: 0, gain: null });
    expect(toRise).toEqual({ inTime: 0, needed: scenario.mastery.up.hitsInTime, window: scenario.mastery.window });
  });
});

describe('the weeks of a level', () => {
  it('have seven days each, and the last one ends today', () => {
    const counts = levelIn([run(today, first, 1000), run(today - 6, first, 1000), run(today - 7, first, 1000)]).weeks.map((week) => week.answers);
    expect(counts.slice(-2)).toEqual([enoughAnswers, 2 * enoughAnswers]);
  });

  it('leave out what is older, which still counts as answered', () => {
    const oldest = today - 7 * shownWeeks + 1;
    expect(levelIn([run(oldest, first, 1000)]).weeks[0]?.answers).toBe(enoughAnswers);
    const older = levelIn([run(oldest - 1, first, 1000)]);
    expect(older).toMatchObject({ answered: enoughAnswers, typicalMs: null });
    expect(older.weeks.every(({ answers }) => answers === 0)).toBe(true);
  });

  it('accept tomorrow, from a trip, and not a clock that was far ahead', () => {
    expect(levelIn([run(today + 1, first, 1000)]).weeks.at(-1)?.answers).toBe(enoughAnswers);
    expect(levelIn([run(today + 30, first, 1000)]).weeks.at(-1)?.answers).toBe(0);
  });

  it('take the median time of the right answers only', () => {
    const answers = [1000, 2000, 3000, 4000, 60_000].map((latencyMs) => ({ attempt: { skillTag: first, isCorrect: true, latencyMs } }));
    const wrong = { attempt: { skillTag: first, isCorrect: false, latencyMs: 1 } };
    expect(levelIn([{ day: today, answers: [...answers, wrong, wrong] }]).typicalMs).toBe(3000);
  });

  it('round the accuracy down, so 100% has no mistake', () => {
    expect(levelIn([run(today, first, 1000, 299, 1)]).percent).toBe(99);
    expect(levelIn([run(today, first, 1000, 5)]).percent).toBe(100);
  });

  it('need enough answers for the accuracy, and enough right ones for the time', () => {
    expect(levelIn([run(today, first, 1000, enoughAnswers - 1)])).toMatchObject({ typicalMs: null, percent: null });
    expect(levelIn([run(today, first, 1000, enoughAnswers - 1, 1)])).toMatchObject({ typicalMs: null, percent: 80 });
    expect(levelIn([run(today, first, 1000, 0, 5)])).toMatchObject({ typicalMs: null, percent: 0 });
  });

  it('give the level the numbers of the last one that has them', () => {
    expect(levelIn([run(today - 20, first, 3000), run(today, first, 1000, 1)]).typicalMs).toBe(3000);
  });

  it('never put a time of long ago beside the accuracy of now', () => {
    const level = levelIn([run(today - 70, first, 3000, 10), run(today, first, 1000, 0, 10)]);
    expect(level).toMatchObject({ measuredIn: 11, typicalMs: null, percent: 0 });
  });

  it('do not mix the levels', () => {
    const runs = [run(today, first, 1000), run(today, second, 4000)];
    expect([levelIn(runs).typicalMs, levelIn(runs, second).typicalMs]).toEqual([1000, 4000]);
  });
});

describe('what the Training knows', () => {
  it('is the only source of the mastery, however good the other runs are', () => {
    const { levels, mastered } = of([run(today, first, 100, 500)]);
    expect(mastered).toBe(0);
    expect(levels.some(({ isMastered }) => isMastered)).toBe(false);
  });

  it('gives where the person is, what is mastered, and what the test passed', () => {
    const progress = at(third, { mastered: [second], targetTimes: { [first]: 2500, [third]: 4000 } });
    const { levels, mastered } = of([], progress);
    const states = levels.slice(0, 4).map(({ isMastered, isCurrent, passedTest }) => [isMastered, isCurrent, passedTest]);
    expect(states).toEqual([[false, false, true], [true, false, false], [false, true, false], [false, false, false]]);
    expect(mastered).toBe(1);
    expect(levels[0]?.targetMs).toBe(2500);
    expect(levels[3]?.targetMs).toBe(scenario.track[3]?.refMs);
  });

  it('counts for the next level only right answers in the personal time', () => {
    const counting = [
      { isCorrect: true, latencyMs: 1999 },
      { isCorrect: true, latencyMs: 2001 },
      { isCorrect: false, latencyMs: 10 },
    ];
    expect(of([], at(second, { counting, targetTimes: { [second]: 2000 } })).toRise.inTime).toBe(1);
  });

  it('says in how many days a review comes back, and 0 when it is late', () => {
    const waiting = (skillTag: SkillTag, dueOn: number) => ({ skillTag, passed: 0, hits: 0, dueOn });
    const queue = [waiting(first, today - 3), waiting(second, today), waiting(third, today + 1)];
    const { levels } = of([], at(fourth, { reviews: { queue, firm: [] } }));
    expect(levels.slice(0, 4).map(({ reviewIn }) => reviewIn)).toEqual([0, 0, 1, null]);
  });
});

describe('the gain of time', () => {
  const before = today - 40;
  const pair = (skill: SkillTag, from: number, to: number) => [run(before, skill, from), run(today, skill, to)];

  it('is the middle change among the levels, each against itself', () => {
    const runs = [...pair(first, 4000, 2000), ...pair(second, 4000, 3000), ...pair(third, 4000, 3600)];
    expect(of(runs).gain).toEqual({ percent: 25, levels: 3 });
  });

  it('joins the few answers of several weeks', () => {
    const few = [first, second, third].flatMap((skill) =>
      [today - 60, today - 50, today - 40].map((day) => run(day, skill, 4000, 2)).concat([today - 20, today - 10, today].map((day) => run(day, skill, 3000, 2))),
    );
    expect(of(few).gain).toEqual({ percent: 25, levels: 3 });
    expect(of(few).levels[0]?.typicalMs).toBeNull();
  });

  it('does not lose a point to the division', () => {
    expect(of([first, second, third].flatMap((skill) => pair(skill, 5000, 2800))).gain?.percent).toBe(44);
  });

  it('does not see a harder level as getting slower', () => {
    const runs = [...pair(first, 4000, 3000), ...pair(second, 4000, 3000), ...pair(third, 4000, 3000), run(today, fourth, 20_000)];
    expect(of(runs).gain).toEqual({ percent: 25, levels: 3 });
  });

  it('needs three levels, and says nothing to who is not faster', () => {
    expect(of([...pair(first, 4000, 2000), ...pair(second, 4000, 2000)]).gain).toBeNull();
    for (const now of [4000, 3990, 6000]) {
      expect(of([first, second, third].flatMap((skill) => pair(skill, 4000, now))).gain).toBeNull();
    }
  });
});

describe('a year of answers', () => {
  const random = createRandom('year');
  const year = Array.from({ length: 1000 }, (): AnsweredRun => ({
    day: today - random.int(0, 364),
    answers: Array.from({ length: 60 }, () => ({
      attempt: { skillTag: random.pick(track), isCorrect: random.int(1, 10) > 1, latencyMs: random.int(500, 9000) },
    })),
  }));

  it('gives the same numbers in any order', () => {
    expect(of(year.toReversed())).toEqual(of(year));
  });

  it('is ready in less than 200 ms', () => {
    of(year);
    const times = [1, 2, 3].map(() => {
      const from = performance.now();
      of(year);
      return performance.now() - from;
    });
    // The best of three: what is measured is the calculation, not what else the machine is doing.
    expect(Math.min(...times)).toBeLessThan(200);
  });
});

describe('the records', () => {
  const rules = { id: 'climb-a', version: 1, fingerprint: '0123456789abcdef' };
  const scored = (order: number, total: number, more: Partial<ScoredRun['result']> = {}): ScoredRun => ({
    order,
    result: { scenario: rules, engineVersion, countsForRecord: true, total, ...more },
  });

  it('are the highest total and the last ones, from the oldest to the newest', () => {
    expect(recordsOf(rules, [scored(3, 200), scored(1, 100), scored(2, 900)])).toEqual({ record: 900, last: [100, 900, 200] });
    const many = Array.from({ length: shownRuns + 5 }, (_, i) => scored(i, i));
    expect(recordsOf(rules, many).last).toEqual(many.slice(5).map(({ result }) => result.total));
  });

  it('leave out other rules, another engine and runs that do not count', () => {
    const others = [
      scored(1, 500, { countsForRecord: false }),
      scored(2, 500, { engineVersion: engineVersion + 1 }),
      ...[{ id: 'climb-b' }, { version: 2 }, { fingerprint: 'f'.repeat(16) }].map((more) => scored(3, 500, { scenario: { ...rules, ...more } })),
    ];
    expect(recordsOf(rules, others)).toEqual({ record: null, last: [] });
  });

  it('do not take a run without points as one to beat', () => {
    expect(recordsOf(rules, [scored(1, 0)])).toEqual({ record: null, last: [0] });
  });
});

describe('reading from the device', () => {
  const climb = load([climbAddSub]);
  beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
  afterEach(() => vi.unstubAllGlobals());

  it('works with nothing stored', async () => {
    const { evolution, records, hasStarted } = await readEvolution(scenario, [climb], today);
    expect(evolution).toEqual(evolutionOf(scenario, nobody, [], today, false));
    expect({ records, hasStarted }).toEqual({ records: [{ record: null, last: [] }], hasStarted: false });
  });

  it('joins the Training and a Climb, and agrees with what the Training shows', async () => {
    const training = trainingEntry(giveMany(start(nobody), 30), 2000);
    if (!training) throw new Error('Nothing to store');
    await saveEntry(training);
    const { result, answers } = play(climb, 'ana', (answered) => answered < 12) as EndedClimb;
    await saveRun({ id: 'a', endedAt: 3000, day: today, result, answers });

    const { evolution, records, hasStarted } = await readEvolution(scenario, [climb], today);
    const { progress } = await readProgress(scenario);
    const answered = evolution.levels.reduce((sum, level) => sum + level.answered, 0);
    expect(answered).toBe(30 + answers.length);
    expect(evolution.levels.filter(({ isMastered }) => isMastered).map(({ skill }) => skill)).toEqual(progress.mastered);
    expect(evolution.levels.find(({ isCurrent }) => isCurrent)?.skill).toBe(progress.level);
    expect(records).toEqual([{ record: result.total, last: [result.total] }]);
    expect(hasStarted).toBe(true);
  });

  it('counts what could not be saved yet', async () => {
    const held = trainingEntry(giveMany(start(nobody), 8), 2000);
    if (!held) throw new Error('Nothing to hold');
    const { evolution } = await readEvolution(scenario, [climb], today, [held]);
    expect(evolution.levels.reduce((sum, level) => sum + level.answered, 0)).toBe(8);
  });
});
