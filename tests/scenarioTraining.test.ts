import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import training from '../scenarios/training.json';
import { skillTags } from '../src/core/engine/questionList';
import type { ScenarioError } from '../src/core/scenario/errors';
import { errorsOf, loadAny, loadTraining, withValue, type Path } from './scenarios';

/** The track of docs/game-rules.md, copied from the approved text. */
const approvedTrack = `
  add_1d sub_1d mul_table_2_5 add_2d_1d add_no_carry_2d
  sub_2d_1d sub_no_borrow_2d mul_table_6_9 add_carry_2d sub_borrow_2d
  div_table mul_table_10_12 add_3d_1d sub_3d_1d add_no_carry_3d sub_no_borrow_3d
  mul_2d_1d add_3d_2d sub_3d_2d div_exact_2d_1d add_carry_3d sub_borrow_round sub_borrow_3d
  div_exact_3d_1d mul_near_base_2d chain_3step mul_2d_2d`;

describe('scenarios/training.json', () => {
  const scenario = loadTraining(training);

  it('loads with the values of the file', () => {
    expect(scenario).toMatchObject(training);
  });

  it('has every level once, in the approved order', () => {
    const skills = scenario.track.map(({ skill }) => skill);
    expect(skills).toEqual(approvedTrack.trim().split(/\s+/));
    expect(skills.toSorted()).toEqual(skillTags.toSorted());
  });

  it('gives the points and the reference time of the Climb to the levels that the Climb has', () => {
    for (const { skills, points, refMs } of climbAddSub.rungs) {
      for (const skill of skills) expect(scenario.track).toContainEqual({ skill, points, refMs });
    }
  });
});

describe('an impossible Training is refused with the field, the value and the limit', () => {
  it.each<[Path, unknown, string, Omit<ScenarioError, 'scenarioId' | 'path' | 'value'>]>([
    [['durationMs'], 0, 'durationMs', { reason: 'below_min', limit: 1 }],
    [['mix', 'weakPoint'], 0, 'mix.weakPoint', { reason: 'below_min', limit: 1 }],
    [['mix', 'warmUp'], -1, 'mix.warmUp', { reason: 'below_min', limit: 0 }],
    [['mix', 'recentMistakes'], 0.2, 'mix.recentMistakes', { reason: 'wrong_type', limit: 'int' }],
    [['mix', 'recentMistakes'], 101, 'mix.recentMistakes', { reason: 'above_max', limit: 100 }],
    [['track'], [], 'track', { reason: 'below_min', limit: 1 }],
    [['track', 2, 'skill'], 'add_9d', 'track[2].skill', { reason: 'not_allowed', limit: skillTags }],
    [['track', 2, 'skill'], 'sub_1d', 'track[2].skill', { reason: 'repeated' }],
    [['track', 2, 'refMs'], 0, 'track[2].refMs', { reason: 'below_min', limit: 1 }],
    [['mastery', 'window'], 0, 'mastery.window', { reason: 'below_min', limit: 1 }],
    [['mastery', 'up', 'hitsInTime'], 21, 'mastery.up.hitsInTime', { reason: 'above_max', limit: 20 }],
    [['mastery', 'up', 'hitsInTime'], 0, 'mastery.up.hitsInTime', { reason: 'below_min', limit: 1 }],
    [['mastery', 'down', 'hitsBelow'], 19, 'mastery.down.hitsBelow', { reason: 'above_max', limit: 18 }],
    [['mastery', 'mastered', 'from'], 0.905, 'mastery.mastered.from', { reason: 'not_hundredths', limit: 0.01 }],
    [['mastery', 'mastered', 'targetTimeCut'], 1, 'mastery.mastered.targetTimeCut', { reason: 'above_max', limit: 0.99 }],
    [['reviews', 'intervals', 1], 0, 'reviews.intervals[1]', { reason: 'below_min', limit: 1 }],
    [['reviews', 'intervals', 1], 2.5, 'reviews.intervals[1]', { reason: 'wrong_type', limit: 'int' }],
    [['reviews', 'hits'], 0, 'reviews.hits', { reason: 'below_min', limit: 1 }],
    [['placement', 'questions'], 0, 'placement.questions', { reason: 'below_min', limit: 1 }],
    [['placement', 'hitsToPass'], 6, 'placement.hitsToPass', { reason: 'above_max', limit: 5 }],
    [['placement', 'targetTimeShare'], 0, 'placement.targetTimeShare', { reason: 'below_min', limit: 0.01 }],
    [['scoring', 'speed', 'max'], 0.9, 'scoring.speed.max', { reason: 'below_min', limit: 1 }],
    [['rungs'], [], 'rungs', { reason: 'unknown_key' }],
  ])('%j = %j', (path, value, pathText, expected) => {
    expect(errorsOf([withValue(training, path, value)], 'training')).toEqual([
      { scenarioId: 'training', path: pathText, value, ...expected },
    ]);
  });

  it('needs at least one review', () => {
    expect(errorsOf([withValue(training, ['reviews', 'intervals'], [])], 'training')).toEqual([
      { scenarioId: 'training', path: 'reviews.intervals[0]', reason: 'missing' },
    ]);
  });

  it('asks for the kind of run first, because it says which other fields there are', () => {
    expect(errorsOf([withValue(training, ['run'], undefined)], 'training')).toEqual([
      { scenarioId: 'training', path: 'run', reason: 'missing' },
    ]);
  });
});

describe('a scenario that inherits a Training', () => {
  const { schema, version, author, name, description, difficulty } = training;
  const child = { schema, version, author, name, description, difficulty, id: 'child', extends: 'training@1' };

  it('changes only what the file says', () => {
    const scenario = loadAny([training, { ...child, mix: { warmUp: 2 } }], 'child');
    expect(scenario).toMatchObject({ run: 'training', track: training.track });
    expect(scenario).toHaveProperty('mix', { weakPoint: 7, recentMistakes: 2, warmUp: 2 });
  });

  // Each file wrote only one of two fields, so the error cannot be in the one it inherited.
  it.each([
    [{ mastery: { window: 10 } }, 'mastery.window', 10, 18],
    [{ mastery: { up: { hitsInTime: 13 } } }, 'mastery.up.hitsInTime', 13, 14],
    [{ placement: { questions: 3 } }, 'placement.questions', 3, 4],
  ])('points at the field that %j wrote', (own, path, value, limit) => {
    expect(errorsOf([training, { ...child, ...own }], 'child')).toEqual([
      { scenarioId: 'child', path, reason: 'below_min', value, limit },
    ]);
  });

  it('cannot become another kind of run', () => {
    const refused = { scenarioId: 'child', path: 'run', reason: 'not_allowed' };
    expect(errorsOf([training, { ...child, run: 'climb' }], 'child')).toEqual([
      { ...refused, value: 'climb', limit: ['training'] },
    ]);
    expect(errorsOf([climbAddSub, { ...child, extends: 'climb-add-sub@1', run: 'training' }], 'child')).toEqual([
      { ...refused, value: 'training', limit: ['climb'] },
    ]);
  });
});
