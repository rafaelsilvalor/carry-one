import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { skillTags } from '../src/core/engine/questionList';
import type { ScenarioError } from '../src/core/scenario/errors';
import { errorsOf, loadAny, loadSprint, withValue, type Path } from './scenarios';
import { sprintFile } from './sprints';

const id = 'sprint-test';

describe('a Sprint scenario', () => {
  it('loads with the values of the file', () => {
    expect(loadSprint(sprintFile)).toMatchObject(sprintFile);
  });

  it('takes a list of levels, a duration and a bonus of any size', () => {
    const one = { ...sprintFile, durationMs: 1, answersForBonus: 1, levels: sprintFile.levels.slice(0, 1) };
    expect(loadSprint(one)).toMatchObject(one);
  });
});

describe('an impossible Sprint is refused with the field, the value and the limit', () => {
  it.each<[Path, unknown, string, Omit<ScenarioError, 'scenarioId' | 'path' | 'value'>]>([
    [['durationMs'], 0, 'durationMs', { reason: 'below_min', limit: 1 }],
    [['durationMs'], 1.5, 'durationMs', { reason: 'wrong_type', limit: 'int' }],
    [['answersForBonus'], 0, 'answersForBonus', { reason: 'below_min', limit: 1 }],
    [['levels'], [], 'levels', { reason: 'below_min', limit: 1 }],
    [['levels', 2, 'skill'], 'add_9d', 'levels[2].skill', { reason: 'not_allowed', limit: skillTags }],
    [['levels', 2, 'skill'], 'div_table', 'levels[2].skill', { reason: 'repeated' }],
    [['levels', 2, 'points'], 0, 'levels[2].points', { reason: 'below_min', limit: 1 }],
    [['levels', 2, 'refMs'], 0, 'levels[2].refMs', { reason: 'below_min', limit: 1 }],
    [['scoring', 'speed', 'max'], 0.9, 'scoring.speed.max', { reason: 'below_min', limit: 1 }],
    [['end'], { mistakes: 3 }, 'end', { reason: 'unknown_key' }],
  ])('%j = %j', (path, value, pathText, expected) => {
    expect(errorsOf([withValue(sprintFile, path, value)], id)).toEqual([
      { scenarioId: id, path: pathText, value, ...expected },
    ]);
  });

  it.each(['durationMs', 'levels', 'answersForBonus', 'scoring'])('asks for %s', (path) => {
    expect(errorsOf([withValue(sprintFile, [path], undefined)], id)).toEqual([{ scenarioId: id, path, reason: 'missing' }]);
  });
});

describe('a scenario that inherits a Sprint', () => {
  const { schema, version, author, name, description, difficulty, levels } = sprintFile;
  const child = { schema, version, author, name, description, difficulty, id: 'child', extends: `${id}@1` };

  it('changes only what the file says', () => {
    const scenario = loadAny([sprintFile, { ...child, levels: levels.slice(0, 1) }], 'child');
    expect(scenario).toMatchObject({ run: 'sprint', durationMs: 120_000, answersForBonus: 10, levels: levels.slice(0, 1) });
  });

  it.each<[Path, unknown]>([
    [['durationMs'], 60_000],
    [['answersForBonus'], 5],
    [['levels', 0, 'points'], 51],
  ])('has another fingerprint when %j changes', (path, value) => {
    const changed = loadSprint(withValue(sprintFile, path, value));
    expect(changed.fingerprint).not.toBe(loadSprint(sprintFile).fingerprint);
  });

  it('cannot come from a Climb', () => {
    const file = { ...child, extends: 'climb-add-sub@1', run: 'sprint' };
    expect(errorsOf([climbAddSub, file], 'child')).toEqual([
      { scenarioId: 'child', path: 'run', reason: 'not_allowed', value: 'sprint', limit: ['climb'] },
    ]);
  });
});
