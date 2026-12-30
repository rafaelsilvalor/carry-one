import { describe, expect, it } from 'vitest';
import addSub from '../scenarios/climb-add-sub.json';
import allAreas from '../scenarios/climb-all-areas.json';
import hardFile from '../scenarios/sprint-hard.json';
import lightFile from '../scenarios/sprint-light.json';
import mediumFile from '../scenarios/sprint-medium.json';
import { leaveSprint } from '../src/core/engine/sprint';
import { missingForBonus, performanceOf } from '../src/ui/result/resultView';
import { loadRuns, rowsOf } from '../src/ui/start/runs';
import { give, giveMany, scenario, start } from './sprints';

const { climbs, sprints, errors } = loadRuns([hardFile, addSub, lightFile, allAreas, mediumFile]);
const choices = [...climbs, ...sprints];
const [light, medium, hard] = sprints;
if (climbs[0] === undefined || light === undefined || medium === undefined || hard === undefined) throw new Error('A run is missing');
const climb = climbs[0];

describe('the runs of the start', () => {
  it('has the difficulties from the easiest to the hardest, apart from the climbs', () => {
    expect(errors).toEqual([]);
    expect(sprints.map(({ id }) => id)).toEqual(['sprint-light', 'sprint-medium', 'sprint-hard']);
    expect(climbs.every(({ run }) => run === 'climb')).toBe(true);
  });

  it('puts every difficulty in one line, after the climbs', () => {
    const rows = rowsOf(choices, climb, null);
    expect(rows.map(({ choice }) => choice.id)).toEqual([...climbs.map(({ id }) => id), 'sprint-light']);
    expect(rows.at(-1)?.sprints).toEqual(sprints);
  });

  it('opens the line on the chosen difficulty, and on the last one while a climb is chosen', () => {
    expect(rowsOf(choices, hard, 'sprint-medium').at(-1)?.choice).toBe(hard);
    expect(rowsOf(choices, climb, 'sprint-medium').at(-1)?.choice).toBe(medium);
    expect(rowsOf(choices, climb, 'gone').at(-1)?.choice).toBe(light);
  });

  it('has no line for the Sprint when its files are bad', () => {
    expect(rowsOf(climbs, climb, 'sprint-hard')).toEqual(climbs.map((choice) => ({ choice })));
  });
});

describe('the result of a Sprint', () => {
  const over = scenario.durationMs;

  it('says how many answers the bonus asks for, only when they were fewer', () => {
    expect(missingForBonus(leaveSprint(giveMany(start(), scenario.answersForBonus - 1), over))).toBe(scenario.answersForBonus);
    expect(missingForBonus(leaveSprint(giveMany(start(), scenario.answersForBonus), over))).toBeNull();
  });

  it('has the accuracy, the typical time and the weak point', () => {
    const run = leaveSprint(give(giveMany(start(), 3), false), over);
    expect(performanceOf(run)).toMatchObject({ percent: 75, seconds: 10 });
    expect(performanceOf(leaveSprint(start(), over))).toBeNull();
  });
});
