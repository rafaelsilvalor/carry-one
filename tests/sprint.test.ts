import { describe, expect, it } from 'vitest';
import { createRandom } from '../src/core/engine/random';
import { answerSprint, leaveSprint, type Sprint } from '../src/core/engine/sprint';
import { seeds } from './samples';
import { loadSprint, withValue } from './scenarios';
import { ended, give, giveMany, playing, scenario, sprintFile, start } from './sprints';

const duration = 120_000;
const skills = sprintFile.levels.map(({ skill }) => skill);

const prompts = (run: Sprint) => run.answers.map(({ question }) => JSON.stringify(question.prompt));

describe('the questions', () => {
  it('has each level once in every block', () => {
    for (const seed of seeds) {
      const asked = giveMany(start(seed), 20).answers.map(({ question }) => question.skillTag);
      for (let from = 0; from < 20; from += 4) {
        expect(asked.slice(from, from + 4).toSorted(), seed).toEqual(skills.toSorted());
      }
    }
  });

  it('shuffles each block again, into any order', () => {
    const blocks = seeds.map((seed) => {
      const asked = giveMany(start(seed), 8).answers.map(({ question }) => question.skillTag);
      return [asked.slice(0, 4).join(), asked.slice(4).join()] as const;
    });
    expect(new Set(blocks.map(([first]) => first)).size).toBe(24);
    // By chance, 1 in 24 has the same order twice.
    expect(blocks.filter(([first, second]) => first === second).length).toBeLessThan(seeds.length / 10);
  });

  it('is the same list for anyone with the same seed, whatever they answer and however long they take', () => {
    for (const seed of seeds.slice(0, 100)) {
      const random = createRandom(`luck:${seed}`);
      let hurried: Sprint = start(seed);
      for (let i = 0; i < 25; i += 1) {
        hurried = give(hurried, random.int(0, 1) === 1, { latencyMs: random.int(200, 9000), elapsedMs: i * 100 });
      }
      expect(prompts(hurried), seed).toEqual(prompts(giveMany(start(seed), 25)));
    }
  });

  it('is another list with another seed', () => {
    const lists = seeds.map((seed) => prompts(giveMany(start(seed), 5)).join());
    expect(new Set(lists).size).toBe(seeds.length);
  });

  it('never has the same question twice in a row, even with two levels that share questions', () => {
    // 300 - 148 is in both.
    const sharing = loadSprint(
      withValue(sprintFile, ['levels'], [
        { skill: 'sub_borrow_round', points: 120, refMs: 11_000 },
        { skill: 'sub_borrow_3d', points: 120, refMs: 11_000 },
      ]),
    );
    const only = loadSprint(withValue(sprintFile, ['levels'], [{ skill: 'mul_table_6_9', points: 50, refMs: 4500 }]));
    for (const rules of [scenario, sharing, only]) {
      for (const seed of seeds.slice(0, 100)) {
        const asked = prompts(giveMany(start(seed, rules), 40));
        asked.forEach((prompt, index) => expect(prompt, seed).not.toBe(asked[index - 1]));
      }
    }
  });
});

describe('points', () => {
  it('uses the points and the reference time of the level of each question', () => {
    // 3 s is ×1.33 against 4.5 s, ×1.4 against 5 s, and ×1.5 against 6 s and 7 s.
    const expected: Record<string, number> = { mul_table_6_9: 67, div_table: 84, add_carry_2d: 90, sub_borrow_2d: 120 };
    for (const seed of seeds.slice(0, 40)) {
      const [first] = playing(give(start(seed), true, { latencyMs: 3000 })).answers;
      expect(first?.points).toBe(expected[first?.question.skillTag ?? '']);
    }
  });

  it('has the first step of the streak at the 5th hit in a row, and a mistake takes it back without ending the run', () => {
    const only = loadSprint(withValue(sprintFile, ['levels'], [{ skill: 'sub_borrow_2d', points: 80, refMs: 7000 }]));
    const run = giveMany(start('seed-1', only), 12, (answered) => answered !== 6);
    expect(run.answers.map(({ points }) => points)).toEqual([80, 80, 80, 80, 96, 96, 0, 80, 80, 80, 80, 96]);
    expect(run.points).toBe(928);
    expect(run.streak).toBe(5);
  });

  it('goes on after any number of mistakes', () => {
    expect(giveMany(start(), 50, () => false)).toMatchObject({ state: 'playing', points: 0, streak: 0 });
  });
});

describe('the time', () => {
  it('counts an answer given at the last instant, and ends', () => {
    const run = ended(give(giveMany(start(), 3), true, { elapsedMs: duration }));
    expect(run.answers).toHaveLength(4);
    expect(run.result).toMatchObject({ outcome: 'time', countsForRecord: true, hits: 4 });
  });

  it('goes on until the last instant', () => {
    expect(give(start(), true, { elapsedMs: duration - 1 }).state).toBe('playing');
  });

  it('leaves out an answer given after the end, right or wrong, from every number', () => {
    const before = giveMany(start(), 11, (answered) => answered !== 4);
    const expected = ended(leaveSprint(before, duration));
    for (const isHit of [true, false]) {
      const late = give(before, isHit, { elapsedMs: duration + 1, latencyMs: 1 });
      expect(late).toEqual(expected);
    }
    expect(expected.result).toMatchObject({ outcome: 'time', hits: 10, mistakes: 1, medianMs: 10_000 });
  });

  it('ends after the time even when nothing was typed', () => {
    const run = give(start(), true, { typed: '', elapsedMs: duration + 1 });
    expect(ended(run).result.outcome).toBe('time');
  });

  it('takes the duration from the scenario', () => {
    const short = loadSprint(withValue(sprintFile, ['durationMs'], 30_000));
    expect(give(start('seed-1', short), true, { elapsedMs: 29_999 }).state).toBe('playing');
    expect(give(start('seed-1', short), true, { elapsedMs: 30_000 }).state).toBe('ended');
  });
});

describe('leaving', () => {
  it('in the middle ends the run without a record, and keeps the answers', () => {
    const run = leaveSprint(giveMany(start(), 6), duration - 1);
    expect(run.answers).toHaveLength(6);
    expect(run.result).toMatchObject({ outcome: 'left', countsForRecord: false, hits: 6 });
  });

  it('after the time is a whole run', () => {
    expect(leaveSprint(giveMany(start(), 6), duration).result).toMatchObject({ outcome: 'time', countsForRecord: true });
  });
});

describe('the result', () => {
  const finish = (count: number, isHit?: (answered: number) => boolean) =>
    leaveSprint(giveMany(start(), count, isHit), duration).result;

  it('has the accuracy bonus only from the 10th answer on', () => {
    expect(finish(9)).toMatchObject({ accuracy: 1, bonus: 0 });
    const whole = finish(10);
    expect(whole.bonus).toBe(Math.round(whole.points / 4));
    expect(whole.total).toBe(whole.points + whole.bonus);
  });

  it('counts mistakes among those 10', () => {
    const run = finish(10, (answered) => answered !== 0);
    expect(run).toMatchObject({ hits: 9, mistakes: 1, accuracy: 0.9 });
    expect(run.bonus).toBe(Math.round(run.points / 10));
  });

  it('takes the 10 from the scenario', () => {
    const rules = loadSprint(withValue(sprintFile, ['answersForBonus'], 3));
    expect(leaveSprint(giveMany(start('seed-1', rules), 2), duration).result.bonus).toBe(0);
    expect(leaveSprint(giveMany(start('seed-1', rules), 3), duration).result.bonus).toBeGreaterThan(0);
  });

  it('says which rules, engine and seed it had, to compare records', () => {
    const { id, version, fingerprint } = scenario;
    expect(finish(1)).toMatchObject({ scenario: { id, version, fingerprint }, engineVersion: 1, seed: 'seed-1' });
  });

  it('has the level with the lowest accuracy as the weak point', () => {
    const isHit = (run: Sprint) => playing(run).question.skillTag !== 'div_table';
    let run: Sprint = start();
    for (let i = 0; i < 12; i += 1) run = give(run, isHit(run));
    expect(leaveSprint(run, duration).result.weakPoint).toBe('div_table');
  });

  it('has the slowest level against its own reference time when nothing was missed', () => {
    // 7 s is the slowest of all in seconds, but on time. 5.4 s is late for a level of 4.5 s.
    const times: Record<string, number> = { mul_table_6_9: 5400, div_table: 4000, add_carry_2d: 5000, sub_borrow_2d: 7000 };
    let run: Sprint = start();
    for (let i = 0; i < 8; i += 1) run = give(run, true, { latencyMs: times[playing(run).question.skillTag] ?? 0 });
    expect(leaveSprint(run, duration).result.weakPoint).toBe('mul_table_6_9');
  });

  it('has nothing to say without answers', () => {
    expect(finish(0)).toMatchObject({ points: 0, bonus: 0, total: 0, accuracy: null, medianMs: null, weakPoint: null });
  });
});

describe('a run is plain data', () => {
  it('stays the same when nothing was typed or when it has ended', () => {
    const run = giveMany(start(), 2);
    expect(give(run, true, { typed: '' })).toBe(run);
    expect(give(run, true, { typed: '', elapsedMs: duration })).toBe(run);
    const over = leaveSprint(run, 5000);
    expect(leaveSprint(over, duration)).toBe(over);
    const answer = { typed: '1', latencyMs: 1, firstKeyMs: 1, inputSource: 'physical_keyboard', elapsedMs: 1 } as const;
    expect(answerSprint(over, answer)).toBe(over);
  });

  it('is not changed by an answer, and survives a trip through JSON', () => {
    const run = giveMany(start(), 7);
    const copy = structuredClone(run);
    const next = give(run, true);
    expect(run).toEqual(copy);
    expect(give(JSON.parse(JSON.stringify(run)) as Sprint, true)).toEqual(next);
  });

  it('adds up, for any answers at any times', () => {
    for (const seed of seeds) {
      const random = createRandom(`any:${seed}`);
      let run: Sprint = start(seed);
      let elapsedMs = 0;
      let inTime = 0;
      while (run.state === 'playing') {
        const latencyMs = random.int(300, 15_000);
        elapsedMs += latencyMs;
        if (elapsedMs <= duration) inTime += 1;
        run = give(run, random.int(1, 100) <= 80, { latencyMs, elapsedMs });
      }
      const { points, bonus, total, hits, mistakes } = run.result;
      expect(run.answers, seed).toHaveLength(inTime);
      expect(hits + mistakes).toBe(inTime);
      expect(points).toBe(run.answers.reduce((sum, given) => sum + given.points, 0));
      expect(total).toBe(points + bonus);
    }
  });
});
