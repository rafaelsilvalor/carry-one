import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { createRandom, type Random } from '../src/core/engine/random';
import { rulesChanged } from '../src/core/scenario/fingerprint';
import { seeds } from './samples';
import { load, loadAny, withValue, type Path } from './scenarios';

/**
 * The fingerprint of every published version, because records are compared by it.
 * Never edit a line: when the rules of a file change, raise its `version` and add a line.
 */
const published = [
  { id: 'climb-add-sub', version: 1, fingerprint: 'eb40a292f62ddf5c' },
  { id: 'climb-all-areas', version: 1, fingerprint: 'c0af9fff68fd8848' },
  { id: 'sprint-hard', version: 1, fingerprint: '1a818b42b5e1fa94' },
  { id: 'sprint-light', version: 1, fingerprint: 'f47b9495ff1a895c' },
  { id: 'sprint-medium', version: 1, fingerprint: '9eb3331e15e90d26' },
  { id: 'training', version: 1, fingerprint: '78e1e7f20cd4dfe0' },
  { id: 'training', version: 2, fingerprint: '4611c85daf824f0a' },
];

const files = Object.values(import.meta.glob<{ id: string }>('../scenarios/*.json', { eager: true, import: 'default' }));

/** One valid change for each kind of rule. */
const ruleChanges: [Path, unknown][] = [
  [['rungs', 0, 'skills'], ['add_1d', 'sub_1d']],
  [['rungs', 2, 'skills'], ['add_no_carry_2d', 'add_2d_1d']],
  [['rungs', 1, 'points'], 31],
  [['rungs', 7, 'refMs'], 11001],
  [['levelUp', 'hits'], 6],
  [['end', 'mistakes'], 4],
  [['end', 'atTop'], false],
  [['scoring', 'speed', 'min'], 1.01],
  [['scoring', 'speed', 'max'], 1.51],
  [['scoring', 'speed', 'fullAt'], 0.51],
  [['scoring', 'streak', 'every'], 6],
  [['scoring', 'streak', 'step'], 0.21],
  [['scoring', 'streak', 'max'], 2.01],
  [['scoring', 'accuracy', 0, 'from'], 0.91],
  [['scoring', 'accuracy', 1, 'bonus'], 0.26],
  [['scoring', 'accuracy'], []],
];

function shuffled(value: unknown, random: Random): unknown {
  if (Array.isArray(value)) return value.map((item) => shuffled(item, random));
  if (typeof value !== 'object' || value === null) return value;
  const left = Object.entries(value);
  const entries: [string, unknown][] = [];
  while (left.length > 0) {
    for (const [key, item] of left.splice(random.int(0, left.length - 1), 1)) entries.push([key, shuffled(item, random)]);
  }
  return Object.fromEntries(entries);
}

describe('the files in scenarios/', () => {
  it.each(files.map(({ id }) => [id]))('%s loads and has the rules it was published with', (id) => {
    const scenario = loadAny(files, id);
    const known = published.filter((one) => one.id === id && one.version === scenario.version);
    expect(known).toHaveLength(1);
    expect(known.filter((one) => rulesChanged(scenario, one))).toEqual([]);
  });

  it('finds the files', () => {
    expect(files.map(({ id }) => id)).toEqual(expect.arrayContaining(['climb-add-sub', 'climb-all-areas', 'training']));
  });
});

describe('the fingerprint', () => {
  const { fingerprint } = load([climbAddSub]);

  // Calculated outside the game: 64-bit FNV-1a over the rules as JSON with sorted keys.
  it('has the value of the reference calculation', () => {
    expect(fingerprint).toBe('eb40a292f62ddf5c');
  });

  it('ignores the order of the keys', () => {
    for (const seed of seeds) {
      expect(load([shuffled(climbAddSub, createRandom(seed))]).fingerprint, `seed ${seed}`).toBe(fingerprint);
    }
  });

  it.each<[Path, unknown]>([
    [['version'], 2],
    [['author'], 'Ana'],
    [['name', 'en'], 'Another name'],
    [['description', 'fr'], 'Une description'],
    [['difficulty'], 3],
  ])('ignores %j', (path, value) => {
    expect(load([withValue(climbAddSub, path, value)]).fingerprint).toBe(fingerprint);
  });

  it('ignores the id', () => {
    expect(load([{ ...climbAddSub, id: 'other' }], 'other').fingerprint).toBe(fingerprint);
  });

  it('is another one for each change of a rule', () => {
    const all = ruleChanges.map(([path, value]) => load([withValue(climbAddSub, path, value)]).fingerprint);
    expect(new Set([fingerprint, ...all]).size).toBe(ruleChanges.length + 1);
  });

  it('is the same for inherited rules and for rules written in one file', () => {
    const { schema, version, author, name, description, difficulty, scoring } = climbAddSub;
    const identity = { schema, version, author, name, description, difficulty };
    for (const seed of seeds) {
      const random = createRandom(seed);
      const levelUp = { hits: random.int(1, 9) };
      const speed = { max: random.int(100, 300) / 100 };
      const streak = { every: random.int(1, 9), step: random.int(0, 100) / 100 };
      const accuracy = scoring.accuracy.slice(0, random.int(0, 2));
      const child = {
        ...identity,
        id: 'child',
        extends: 'climb-add-sub@1',
        levelUp,
        scoring: { speed, streak, accuracy },
      };
      const whole = {
        ...climbAddSub,
        levelUp,
        scoring: { speed: { ...scoring.speed, ...speed }, streak: { ...scoring.streak, ...streak }, accuracy },
      };
      expect(load([climbAddSub, child], 'child').fingerprint, `seed ${seed}`).toBe(load([whole]).fingerprint);
    }
  });
});

describe('rulesChanged', () => {
  const known = { id: 'climb-add-sub', version: 1, fingerprint: 'eb40a292f62ddf5c' };
  const edited = withValue(climbAddSub, ['levelUp', 'hits'], 6);

  it('warns when the rules changed and the version did not', () => {
    expect(rulesChanged(load([edited]), known)).toBe(true);
  });

  it('warns when what changed was the parent', () => {
    const { schema, author, name, description, difficulty } = climbAddSub;
    const identity = { schema, author, name, description, difficulty };
    const child = { ...identity, id: 'child', version: 1, extends: 'climb-add-sub@1' };
    expect(rulesChanged(load([edited, child], 'child'), load([climbAddSub, child], 'child'))).toBe(true);
  });

  it('says nothing when the version is another, the scenario is another or the rules are the same', () => {
    expect(rulesChanged(load([withValue(edited, ['version'], 2)]), known)).toBe(false);
    expect(rulesChanged(load([edited]), { ...known, id: 'other' })).toBe(false);
    expect(rulesChanged(load([withValue(climbAddSub, ['author'], 'Ana')]), known)).toBe(false);
  });
});
