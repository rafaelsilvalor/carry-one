import { describe, expect, it } from 'vitest';
import trainingFile from '../scenarios/training.json';
import {
  answerPlacement,
  leavePlacement,
  startPlacement,
  type EndedPlacement,
  type Placement,
  type PlacementInProgress,
} from '../src/core/engine/placement';
import { loadTraining, withValue } from './scenarios';
import { seeds } from './samples';
import { scenario, track } from './trainings';

const start = (seed = 'seed-1') => startPlacement(scenario, seed);

function playing(run: Placement): PlacementInProgress {
  if (run.state !== 'playing') throw new Error('The test has ended');
  return run;
}

function ended(run: Placement): EndedPlacement {
  if (run.state !== 'ended') throw new Error('The test has not ended');
  return run;
}

/** A time in milliseconds is a hit, and `null` a mistake, which takes a time that would change any median. */
function give(run: Placement, ...times: (number | null)[]): Placement {
  return times.reduce<Placement>((before, time) => {
    const { value } = playing(before).question.answerSpec;
    return answerPlacement(before, {
      typed: String(time === null ? value + 1 : value),
      latencyMs: time ?? 90_000,
      firstKeyMs: 0,
      inputSource: 'physical_keyboard',
    });
  }, run);
}

const pass = (run: Placement, levels: number) =>
  Array.from({ length: levels }).reduce<Placement>((before) => give(before, 1000, 1000, 1000, 1000, 1000), run);

describe('the placement test', () => {
  // The example of the specification.
  it('places Ana, who stops at the third level', () => {
    let run: Placement = start();
    expect(run.level).toBe('add_1d');
    run = give(run, 3500, 4000, 9000, 3800, 4100);
    expect(run).toMatchObject({ state: 'playing', level: 'sub_1d' });
    run = give(run, 3000, 4000, null, 3900, 4100);
    // The median of 3000, 3900, 4000 and 4100 is 3950, and 90% of it is 3555.
    expect(run.targetTimes).toEqual({ add_1d: 3600, sub_1d: 3555 });
    run = give(run, 1000, null, null, null, 1000);
    const { outcome, result, answers } = ended(run);
    expect(outcome).toBe('stopped');
    expect(result).toEqual({
      scenario: { id: 'training', version: scenario.version, fingerprint: scenario.fingerprint },
      engineVersion: 1,
      seed: 'seed-1',
      level: 'mul_table_2_5',
      targetTimes: { add_1d: 3600, sub_1d: 3555 },
    });
    expect(answers).toHaveLength(15);
    expect(answers.filter(({ attempt }) => !attempt.isCorrect).map(({ attempt }) => attempt.skillTag)).toEqual([
      'sub_1d',
      'mul_table_2_5',
      'mul_table_2_5',
      'mul_table_2_5',
    ]);
  });

  it('asks every question of a level, even when it can no longer be passed', () => {
    const run = give(start(), null, null, null, null);
    expect(run).toMatchObject({ state: 'playing', level: 'add_1d' });
    expect(give(run, 1000)).toMatchObject({ state: 'ended', outcome: 'stopped', level: 'add_1d', targetTimes: {} });
  });

  it.each([
    ['4 right', [1000, null, 1000, 1000, 1000], 'sub_1d'],
    ['3 right', [1000, null, 1000, null, 1000], 'add_1d'],
  ])('with %s, goes on or stops', (_name, times, level) => {
    expect(give(start(), ...times).level).toBe(level);
  });

  it('starts at the last level for who passes them all, each in the order of the track', () => {
    const run = ended(pass(start(), track.length));
    expect(run).toMatchObject({ outcome: 'top', level: track.at(-1) });
    expect(Object.keys(run.targetTimes)).toEqual(track);
    expect(run.answers.map(({ question }) => question.skillTag)).toEqual(track.flatMap((level) => Array(5).fill(level)));
  });

  it('left in the middle, keeps the whole levels and starts where the person was', () => {
    const run = leavePlacement(give(pass(start(), 1), 500, 500, 500, 500));
    expect(run).toMatchObject({ outcome: 'left', result: { level: 'sub_1d', targetTimes: { add_1d: 3000 } } });
    expect(run.answers).toHaveLength(9);
  });

  it('left before the first answer, starts at the first level with nothing measured', () => {
    expect(leavePlacement(start())).toMatchObject({ level: 'add_1d', targetTimes: {}, answers: [] });
  });

  it('changes nothing with an empty answer or after the end, and never changes the run it is given', () => {
    const run = start();
    const before = structuredClone(run);
    const nothing = { typed: '', latencyMs: 1, firstKeyMs: 1, inputSource: 'physical_keyboard' } as const;
    expect(answerPlacement(run, nothing)).toBe(run);
    const end = leavePlacement(give(run, 1000));
    expect(answerPlacement(end, { ...nothing, typed: '1' })).toBe(end);
    expect(leavePlacement(end)).toBe(end);
    expect(run).toEqual(before);
  });

  it('never gives a target time under the reference of the level', () => {
    // 90% of 3334 is 3000.6, and of 3332 is 2998.8. The reference is 3000.
    const targetFor = (time: number) => give(start(), time, time, time, time, time).targetTimes;
    expect(targetFor(20)).toEqual({ add_1d: 3000 });
    expect(targetFor(3332)).toEqual({ add_1d: 3000 });
    expect(targetFor(3334)).toEqual({ add_1d: 3001 });
  });

  it('never gives a target time that could not be stored', () => {
    const tiny = loadTraining(withValue(trainingFile, ['track', 0, 'refMs'], 50));
    expect(give(startPlacement(tiny, 'seed-1'), 20, 20, 20, 20, 20).targetTimes).toEqual({ add_1d: 100 });
  });

  it('takes its numbers from the scenario', () => {
    const placement = { questions: 3, hitsToPass: 1, targetTimeShare: 0.5 };
    const run = startPlacement(loadTraining(withValue(trainingFile, ['placement'], placement)), 'seed-1');
    expect(give(run, null, 7001, null)).toMatchObject({ level: 'sub_1d', targetTimes: { add_1d: 3501 } });
  });

  it('gives the same questions to the same seed, never one twice in a row', () => {
    const asked = (seed: string) => ended(pass(start(seed), track.length)).answers.map(({ question }) => question);
    expect(asked('seed-1')).toEqual(asked('seed-1'));
    expect(asked('seed-1')).not.toEqual(asked('seed-2'));
    for (const seed of seeds.slice(0, 30)) {
      const prompts = asked(seed).map(({ prompt }) => JSON.stringify(prompt));
      expect(prompts.filter((prompt, i) => prompt === prompts[i - 1])).toEqual([]);
    }
  });
});
