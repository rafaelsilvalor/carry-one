import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { leave, startClimb, type Climb, type EndedClimb } from '../src/core/engine/climb';
import type { ClimbResult } from '../src/core/engine/climbResult';
import { describePrompt } from '../src/core/engine/question';
import { performanceOf, standingOf } from '../src/ui/result/resultView';
import { hit, miss, play, shown } from './climbs';
import { load } from './scenarios';

const scenario = load([climbAddSub]);
const start = () => startClimb(scenario, 'ana');

function performed(run: Climb) {
  const performance = performanceOf(leave(run));
  if (performance === null) throw new Error('No answers');
  return performance;
}

function resultWith(changes: Partial<ClimbResult>): ClimbResult {
  const { result } = play(scenario, 'ana', () => false) as EndedClimb;
  return { ...result, ...changes };
}

describe('how the run went', () => {
  it('is nothing without answers', () => {
    expect(performanceOf(leave(start()))).toBeNull();
  });

  it('rounds the accuracy down, so it never reads as a bonus that was not given', () => {
    // 26 of 29 is 89.66%.
    const run = play(scenario, 'ana', (answered) => answered < 26) as EndedClimb;
    expect(run.result.bonus).toBe(0);
    expect(performanceOf(run)?.percent).toBe(89);
    expect(performed(hit(start())).percent).toBe(100);
  });

  it('gives the typical time in seconds, with one decimal', () => {
    expect(performed(hit(start(), 3249)).seconds).toBe(3.2);
    expect(performed(hit(start(), 3251)).seconds).toBe(3.3);
  });

  it('shows a missed question of the weak point', () => {
    const missed = hit(start(), 9000);
    const run = hit(miss(missed, 100), 5000);
    expect(performed(run).weakPoint).toEqual({
      name: 'skill.add_1d',
      example: describePrompt(shown(missed).prompt),
    });
  });

  it('names the level of the weak point, with a question of that level', () => {
    // Slow and wrong in the first level too, but the second one went worse.
    let run = miss(start(), 20_000);
    for (let i = 0; i < 5; i += 1) run = hit(run);
    const inSecond = run;
    expect(performed(miss(inSecond, 100)).weakPoint).toEqual({
      name: 'skill.sub_1d',
      example: describePrompt(shown(inSecond).prompt),
    });
  });

  it('shows the slowest question when none was missed', () => {
    const slow = hit(start(), 100);
    const run = hit(hit(slow, 8000), 200);
    expect(performed(run).weakPoint.example).toEqual(describePrompt(shown(slow).prompt));
  });
});

describe('the run next to the record', () => {
  const keysOf = (changes: Partial<ClimbResult>, record: number | null) => {
    const { isNewRecord, texts } = standingOf(resultWith(changes), record);
    return [isNewRecord, ...texts.map(({ key }) => key)];
  };

  it.each([
    ['celebrates only a higher total', 501, 500, [true, 'result.newRecord', 'result.previousRecord']],
    ['does not call a tie a record', 500, 500, [false, 'result.tiedRecord']],
    ['says the first one without a party', 500, null, [false, 'result.firstRecord']],
    ['says nothing of a first run without points', 0, null, [false]],
  ])('%s', (_name, total, record, expected) => {
    expect(keysOf({ total }, record)).toEqual(expected);
  });

  it('gives the number it was compared with', () => {
    expect(standingOf(resultWith({ total: 500 }), 500).texts).toEqual([
      { key: 'result.tiedRecord', values: { record: 500 } },
    ]);
    expect(standingOf(resultWith({ total: 501 }), 500).texts).toContainEqual({
      key: 'result.previousRecord',
      values: { record: 500 },
    });
  });

  it('says how much is missing', () => {
    expect(standingOf(resultWith({ total: 380 }), 500).texts).toEqual([
      { key: 'result.belowRecord', values: { record: 500, missing: 120 } },
    ]);
  });

  it('never gives a record to a run left in the middle', () => {
    expect(keysOf({ total: 900, countsForRecord: false }, 500)).toEqual([false, 'result.leftRecord']);
    expect(keysOf({ total: 900, countsForRecord: false }, null)).toEqual([false, 'result.leftRecord']);
  });
});
