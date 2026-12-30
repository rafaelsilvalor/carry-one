import { describe, expect, it } from 'vitest';
import { evolutionOf, standingsOf, type LevelWeek } from '../src/core/telemetry/evolution';
import { areaOf, besideOf, chartOf, columnsOf, stateOf, statusOf, weekText } from '../src/ui/evolution/evolutionView';
import { at, scenario, today, track } from './trainings';

const week = (typicalMs: number | null, percent: number | null = null): LevelWeek => ({ answers: 9, typicalMs, percent });
const columns = columnsOf(scenario.track);
const keys = (progress: ReturnType<typeof at>, number: number) => {
  const evolution = evolutionOf(scenario, progress, [], today);
  const level = evolution.levels[number - 1];
  return level === undefined ? [] : statusOf(level, evolution).map(({ key }) => key);
};

describe('the map', () => {
  it('has every level of the track once, in the column of its area', () => {
    expect(track.filter((skill) => areaOf(skill) === undefined)).toEqual([]);
    expect(columns.flatMap(({ levels }) => levels.map(({ skill }) => skill)).toSorted()).toEqual([...track].toSorted());
    expect(areaOf('mul_table_2_5')).toBe('tables');
    expect(areaOf('mul_2d_1d')).toBe('multiply');
  });

  it('goes up, down and to the sides, and stops at the ends', () => {
    expect(besideOf(columns, 'add_1d', 'ArrowUp')).toBe('add_2d_1d');
    expect(besideOf(columns, 'add_1d', 'ArrowDown')).toBeUndefined();
    expect(besideOf(columns, 'add_1d', 'ArrowLeft')).toBeUndefined();
    expect(besideOf(columns, 'add_2d_1d', 'ArrowRight')).toBe('sub_2d_1d');
    // A lower column: its highest block.
    expect(besideOf(columns, 'div_exact_3d_1d', 'ArrowRight')).toBe('chain_3step');
    expect(besideOf(columns, 'chain_3step', 'ArrowRight')).toBeUndefined();
  });

  it('draws every state, and none as the current one before the first training', () => {
    const progress = at('sub_2d_1d', { mastered: ['mul_table_2_5'], targetTimes: { add_1d: 2000, sub_2d_1d: 4000 } });
    const levels = standingsOf(scenario, progress);
    expect(standingsOf(scenario, at('add_1d'), false).map(stateOf)).toEqual(track.map(() => 'open'));
    expect(new Set(levels.map(stateOf))).toEqual(new Set(['tested', 'mastered', 'here', 'open']));
  });
});

describe('the words of a level', () => {
  it('say what is missing only where the person is', () => {
    expect(keys(at('sub_1d'), 2)).toEqual(['evolution.here', 'evolution.toRise']);
    expect(keys(at('sub_1d'), 1)).toEqual(['evolution.open']);
    expect(keys(at('sub_1d', { targetTimes: { add_1d: 2000 } }), 1)).toEqual(['evolution.tested']);
  });

  it('keep what is missing to rise when the person fell back to a mastered level', () => {
    expect(keys(at('add_1d', { mastered: ['add_1d'] }), 1)).toEqual(['evolution.here', 'evolution.mastered', 'evolution.toRise']);
  });

  it('ask to master the last level, which has none after it', () => {
    const last = track[track.length - 1] ?? 'add_1d';
    expect(keys(at(last), track.length)).toEqual(['evolution.here', 'evolution.toMaster']);
    expect(keys(at(last, { mastered: [last] }), track.length)).toEqual(['evolution.here', 'evolution.mastered']);
  });

  it('say when it comes back', () => {
    const waiting = (dueOn: number) => at('sub_1d', { mastered: ['add_1d'], reviews: { queue: [{ skillTag: 'add_1d', passed: 0, hits: 0, dueOn }], firm: [] } });
    expect(keys(waiting(today - 2), 1)).toEqual(['evolution.mastered', 'evolution.reviewToday']);
    expect(keys(waiting(today + 1), 1)).toEqual(['evolution.mastered', 'evolution.reviewTomorrow']);
    expect(keys(waiting(today + 7), 1)).toEqual(['evolution.mastered', 'evolution.reviewInDays']);
  });
});

describe('the chart', () => {
  it('needs two weeks with a point', () => {
    expect(chartOf({ weeks: [week(null), week(2000)], targetMs: 3000 }, 'time')).toBeNull();
  });

  it('starts in the first week with a point, ends today and passes over an empty week', () => {
    const weeks = [week(null), week(4000), week(null), week(2000), week(null)];
    const chart = chartOf({ weeks, targetMs: 3000 }, 'time');
    expect(chart?.points.map(({ week: index, value, x }) => [index, value, x])).toEqual([[1, 4, 0], [3, 2, 2 / 3]]);
    expect(chart?.max).toBeCloseTo(4.6);
    expect(chart?.target).toBeCloseTo(3 / 4.6);
  });

  it('has the whole scale for the accuracy, and no target', () => {
    expect(chartOf({ weeks: [week(null, 50), week(null, 100)], targetMs: 3000 }, 'accuracy')).toMatchObject({ max: 100, target: null, points: [{ y: 0.5 }, { y: 1 }] });
  });

  it('names the weeks from today back', () => {
    const weeks = [0, 0, 0];
    expect([2, 1, 0].map((index) => weekText(index, weeks).key)).toEqual(['evolution.thisWeek', 'evolution.oneWeekAgo', 'evolution.weeksAgo']);
  });
});
