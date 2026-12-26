import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { errorsOf, load, withValue } from './scenarios';

const identity = {
  schema: 1,
  version: 1,
  author: 'Ana',
  name: { en: 'Fast climb' },
  description: { en: 'Speed is worth more.' },
  difficulty: 2,
};
const fast = { ...identity, id: 'fast', extends: 'climb-add-sub@1', scoring: { speed: { max: 2 } } };

describe('extends', () => {
  it('changes only what the file says', () => {
    const { name, scoring, rungs, levelUp, end } = load([climbAddSub, fast], 'fast');
    expect(name).toEqual({ en: 'Fast climb' });
    expect(scoring).toEqual({ ...climbAddSub.scoring, speed: { min: 1, max: 2, fullAt: 0.5 } });
    expect({ rungs, levelUp, end }).toEqual({
      rungs: climbAddSub.rungs,
      levelUp: climbAddSub.levelUp,
      end: climbAddSub.end,
    });
  });

  it('replaces a whole list', () => {
    const rungs = [{ skills: ['add_1d'], points: 10, refMs: 2000 }];
    expect(load([climbAddSub, { ...fast, rungs }], 'fast').rungs).toEqual(rungs);
  });

  it('inherits through more than one file, in any order', () => {
    const faster = { ...identity, id: 'faster', extends: 'fast@1', levelUp: { hits: 3 } };
    const { scoring, levelUp, end } = load([faster, climbAddSub, fast], 'faster');
    expect([scoring.speed.max, levelUp.hits, end.mistakes]).toEqual([2, 3, 3]);
  });

  it('never inherits who the scenario is', () => {
    const anonymous = { id: 'anonymous', extends: 'climb-add-sub@1' };
    expect(errorsOf([climbAddSub, anonymous], 'anonymous').map(({ path, reason }) => [path, reason])).toEqual(
      ['schema', 'version', 'author', 'name', 'description', 'difficulty'].map((path) => [path, 'missing']),
    );
  });

  it('validates the values after inheriting', () => {
    const slow = { ...fast, scoring: { speed: { max: 0.5 } } };
    expect(errorsOf([climbAddSub, slow], 'fast')).toEqual([
      { scenarioId: 'fast', path: 'scoring.speed.max', reason: 'below_min', value: 0.5, limit: 1 },
    ]);
  });

  // The file wrote only `min`, so the error cannot be in the `max` it inherited.
  it('points at the field this file wrote when it conflicts with an inherited one', () => {
    const inverted = { ...fast, scoring: { speed: { min: 3 } } };
    expect(errorsOf([climbAddSub, inverted], 'fast')).toEqual([
      { scenarioId: 'fast', path: 'scoring.speed.min', reason: 'above_max', value: 3, limit: 1.5 },
    ]);
  });

  it('says when the problem is in the parent', () => {
    expect(errorsOf([withValue(climbAddSub, ['levelUp', 'hits'], 0), fast], 'fast')).toEqual([
      { scenarioId: 'climb-add-sub', path: 'levelUp.hits', reason: 'below_min', value: 0, limit: 1 },
    ]);
  });

  it('does not let a file change the prototype of the rules', () => {
    const sneaky: unknown = JSON.parse(JSON.stringify(fast).replace('"speed":{', '"speed":{"__proto__":{"min":9},'));
    expect(errorsOf([climbAddSub, sneaky], 'fast')).toMatchObject([
      { path: 'scoring.speed.__proto__', reason: 'unknown_key' },
    ]);
  });
});

describe('a file that cannot be resolved is refused', () => {
  const error = { scenarioId: 'fast', path: 'extends' };

  it('when nobody has the id', () => {
    expect(errorsOf([climbAddSub, null, 'text'], 'fast')).toEqual([
      { scenarioId: 'fast', path: '', reason: 'scenario_not_found' },
    ]);
  });

  it('when two files have the id', () => {
    expect(errorsOf([fast, climbAddSub, fast], 'fast')).toEqual([
      { scenarioId: 'fast', path: 'id', reason: 'scenario_repeated', value: 'fast' },
    ]);
  });

  it('when the parent is missing', () => {
    expect(errorsOf([fast], 'fast')).toEqual([
      { ...error, reason: 'scenario_not_found', value: 'climb-add-sub@1' },
    ]);
  });

  it('when the parent has another version', () => {
    expect(errorsOf([withValue(climbAddSub, ['version'], 2), fast], 'fast')).toEqual([
      { ...error, reason: 'parent_other_version', value: 'climb-add-sub@1', limit: 'climb-add-sub@2' },
    ]);
  });

  it.each([['climb-add-sub'], ['climb-add-sub@'], ['climb-add-sub@01'], ['climb-add-sub@latest'], [7], [null]])(
    'when extends is %j',
    (parent) => {
      expect(errorsOf([climbAddSub, { ...fast, extends: parent }], 'fast')).toEqual([
        { ...error, reason: 'wrong_format', value: parent, limit: expect.any(String) },
      ]);
    },
  );

  it('when it inherits through too many files', () => {
    const chain = (parents: number) => [
      climbAddSub,
      ...Array.from({ length: parents }, (_, i) => ({
        ...identity,
        id: `child-${i + 1}`,
        extends: i === 0 ? 'climb-add-sub@1' : `child-${i}@1`,
      })),
    ];
    expect(errorsOf(chain(16), 'child-16')).toEqual([]);
    expect(errorsOf(chain(17), 'child-17')).toEqual([
      { scenarioId: 'child-1', path: 'extends', reason: 'parent_too_deep', value: 'climb-add-sub@1', limit: 16 },
    ]);
    expect(errorsOf(chain(10_000), 'child-10000')).toMatchObject([{ reason: 'parent_too_deep' }]);
  });

  it('when it inherits from itself, directly or not', () => {
    expect(errorsOf([{ ...fast, extends: 'fast@1' }], 'fast')).toEqual([
      { ...error, reason: 'parent_cycle', value: 'fast@1' },
    ]);
    const other = { ...identity, id: 'other', extends: 'fast@1' };
    expect(errorsOf([{ ...fast, extends: 'other@1' }, other], 'fast')).toEqual([
      { scenarioId: 'other', path: 'extends', reason: 'parent_cycle', value: 'fast@1' },
    ]);
  });
});
