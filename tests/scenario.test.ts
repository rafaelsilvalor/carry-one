import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { skillTags } from '../src/core/engine/questionList';
import type { ScenarioError } from '../src/core/scenario/errors';
import { errorsOf, load, withValue, type Path } from './scenarios';

describe('loadScenario', () => {
  it('loads scenarios/climb-add-sub.json with the values of the file', () => {
    expect(load([climbAddSub])).toMatchObject(climbAddSub);
  });

  it('takes a name in any language, and needs the English one', () => {
    const inFrench = withValue(climbAddSub, ['name', 'fr'], 'Escalade');
    expect(load([inFrench]).name).toMatchObject({ 'pt-BR': 'Soma e subtração', fr: 'Escalade' });
    expect(errorsOf([withValue(climbAddSub, ['name', 'en'], undefined)])).toEqual([
      { scenarioId: 'climb-add-sub', path: 'name.en', reason: 'missing' },
    ]);
  });

  it('accepts every skill the engine draws', () => {
    expect(load([withValue(climbAddSub, ['rungs', 0, 'skills'], skillTags)]).rungs[0]?.skills).toEqual(skillTags);
  });
});

describe('an impossible value is refused with the field, the value and the limit', () => {
  it.each<[Path, unknown, string, Omit<ScenarioError, 'scenarioId' | 'path' | 'value'>]>([
    [['schema'], 2, 'schema', { reason: 'not_allowed', limit: ['1'] }],
    [['version'], 0, 'version', { reason: 'below_min', limit: 1 }],
    [['author'], ' ', 'author', { reason: 'wrong_format', limit: expect.any(String) }],
    [['name', 'not a language'], 'x', 'name.not a language', { reason: 'wrong_format', limit: expect.any(String) }],
    [['description', 'fr'], '', 'description.fr', { reason: 'wrong_format', limit: expect.any(String) }],
    [['difficulty'], 0, 'difficulty', { reason: 'below_min', limit: 1 }],
    [['run'], 'marathon', 'run', { reason: 'not_allowed', limit: ['climb', 'training', 'sprint'] }],
    [['rungs'], [], 'rungs', { reason: 'below_min', limit: 1 }],
    [['rungs', 2, 'skills'], [], 'rungs[2].skills', { reason: 'below_min', limit: 1 }],
    [['rungs', 2, 'skills', 1], 'add_9d', 'rungs[2].skills[1]', { reason: 'not_allowed', limit: skillTags }],
    [['rungs', 2, 'skills', 1], 'add_2d_1d', 'rungs[2].skills[1]', { reason: 'repeated' }],
    [['rungs', 2, 'points'], 0, 'rungs[2].points', { reason: 'below_min', limit: 1 }],
    [['rungs', 2, 'points'], 40.5, 'rungs[2].points', { reason: 'wrong_type', limit: 'int' }],
    [['rungs', 2, 'points'], 1_000_001, 'rungs[2].points', { reason: 'above_max', limit: 1_000_000 }],
    [['rungs', 2, 'refMs'], -1, 'rungs[2].refMs', { reason: 'below_min', limit: 1 }],
    [['rungs', 2, 'refMs'], 3_600_001, 'rungs[2].refMs', { reason: 'above_max', limit: 3_600_000 }],
    [['levelUp', 'hits'], 0, 'levelUp.hits', { reason: 'below_min', limit: 1 }],
    [['end', 'mistakes'], '3', 'end.mistakes', { reason: 'wrong_type', limit: 'number' }],
    [['end', 'atTop'], 1, 'end.atTop', { reason: 'wrong_type', limit: 'boolean' }],
    [['scoring', 'speed', 'min'], 0, 'scoring.speed.min', { reason: 'below_min', limit: 0.01 }],
    [['scoring', 'speed', 'max'], 0.9, 'scoring.speed.max', { reason: 'below_min', limit: 1 }],
    [['scoring', 'speed', 'max'], 1.255, 'scoring.speed.max', { reason: 'not_hundredths', limit: 0.01 }],
    [['scoring', 'speed', 'max'], 100.01, 'scoring.speed.max', { reason: 'above_max', limit: 100 }],
    [['scoring', 'speed', 'fullAt'], 1, 'scoring.speed.fullAt', { reason: 'above_max', limit: 0.99 }],
    [['scoring', 'streak', 'every'], 0, 'scoring.streak.every', { reason: 'below_min', limit: 1 }],
    [['scoring', 'streak', 'step'], -0.2, 'scoring.streak.step', { reason: 'below_min', limit: 0 }],
    [['scoring', 'streak', 'max'], 0.5, 'scoring.streak.max', { reason: 'below_min', limit: 1 }],
    [['scoring', 'accuracy', 1, 'from'], 1.01, 'scoring.accuracy[1].from', { reason: 'above_max', limit: 1 }],
    [['scoring', 'accuracy', 1, 'from'], 0.8, 'scoring.accuracy[1].from', { reason: 'below_min', limit: 0.9 }],
    [['scoring', 'accuracy', 1, 'from'], 0.9, 'scoring.accuracy[1].from', { reason: 'repeated' }],
    [['scoring', 'accuracy', 1, 'bonus'], 0.05, 'scoring.accuracy[1].bonus', { reason: 'below_min', limit: 0.1 }],
    // One error per field, even when the value breaks more than one limit.
    [['rungs', 2, 'points'], 1e21, 'rungs[2].points', { reason: 'above_max', limit: 1_000_000 }],
    [['rungs', 2, 'points'], -1e21, 'rungs[2].points', { reason: 'below_min', limit: 1 }],
    [['rungs', 2, 'points'], -1.5, 'rungs[2].points', { reason: 'wrong_type', limit: 'int' }],
    [['levelUp', 'hits'], 1e21, 'levelUp.hits', { reason: 'above_max', limit: Number.MAX_SAFE_INTEGER }],
    [['scoring', 'speed', 'max'], -1.255, 'scoring.speed.max', { reason: 'below_min', limit: 1 }],
    [['rungs'], '', 'rungs', { reason: 'wrong_type', limit: 'array' }],
    [['script'], 'alert(1)', 'script', { reason: 'unknown_key' }],
    [['scoring', 'speed', 'bonus'], 2, 'scoring.speed.bonus', { reason: 'unknown_key' }],
  ])('%j = %j', (path, value, pathText, expected) => {
    expect(errorsOf([withValue(climbAddSub, path, value)])).toEqual([
      { scenarioId: 'climb-add-sub', path: pathText, value, ...expected },
    ]);
  });

  it('refuses a language called __proto__', () => {
    const name: unknown = JSON.parse('{ "en": "Climb", "__proto__": "x" }');
    expect(errorsOf([withValue(climbAddSub, ['name'], name)])).toMatchObject([
      { path: 'name.__proto__', reason: 'wrong_format', value: 'x' },
    ]);
  });

  it('says every problem at once', () => {
    const broken = withValue(withValue(climbAddSub, ['end', 'mistakes'], 0), ['rungs', 0, 'points'], undefined);
    expect(errorsOf([broken]).map(({ path, reason }) => [path, reason])).toEqual([
      ['rungs[0].points', 'missing'],
      ['end.mistakes', 'below_min'],
    ]);
  });

  it('takes every multiplier with two decimal places', () => {
    for (let count = 100; count <= 10_000; count += 1) {
      const max = Number(`${Math.floor(count / 100)}.${String(count % 100).padStart(2, '0')}`);
      expect(errorsOf([withValue(climbAddSub, ['scoring', 'speed', 'max'], max)]), String(max)).toEqual([]);
    }
  });
});
