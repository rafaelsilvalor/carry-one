import { describe, expect, it, vi } from 'vitest';
import { loadRuns } from '../src/ui/start/runs';
import { bars, languageBars, recordBars, type Bars } from '../src/ui/start/bars';
import { enter, goUp, markOn, menuOf, settingsOf, spotAt, type Level, type MenuFacts, type MenuItem, type SettingId } from '../src/ui/start/menu';
import { advance, step, type Setting } from '../src/ui/start/useSettings';
import { scenarioFiles } from '../src/ui/scenarioFiles';
import english from '../locales/en.json';

const { climbs, sprints } = loadRuns(scenarioFiles);
const [easiest] = climbs;
if (easiest === undefined) throw new Error('There is no climb');
const everySetting = new Set<SettingId>(['theme', 'tilt', 'pace', 'waterInQuestions', 'constantsInQuestions', 'sound', 'music', 'volume', 'locale', 'padWay', 'padGuide', 'padSize']);
const facts: MenuFacts = { runs: [...climbs, ...sprints], hasTraining: true, last: easiest, hasPlayed: true, settings: everySetting };

/** Every line, with the way to it. */
function linesOf(level: Level, way: readonly string[] = []): { way: string[]; item: MenuItem }[] {
  return level.items.flatMap((item) => [{ way: [...way, item.id], item }, ...(item.kind === 'level' ? linesOf(item, [...way, item.id]) : [])]);
}
const waysOf = (level: Level) => linesOf(level).map(({ way }) => way.join('/'));

describe('the menu', () => {
  it('has every run of the files, and leads to each one', () => {
    const runs = linesOf(menuOf(facts)).flatMap(({ way, item }) => (item.kind === 'run' ? [way.join('/')] : []));
    expect(runs).toEqual([
      'again',
      ...climbs.map(({ id }) => `play/arcade/climb/${id}`),
      ...sprints.map(({ id }) => `play/arcade/sprint/${id}`),
    ]);
  });

  it('keeps few lines in each level, with ids and texts of their own', () => {
    for (const level of [menuOf(facts), ...linesOf(menuOf(facts)).flatMap(({ item }) => (item.kind === 'level' ? [item] : []))]) {
      expect(level.items.length, level.id).toBeLessThanOrEqual(5);
      expect(new Set(level.items.map(({ id }) => id)).size, level.id).toBe(level.items.length);
      for (const { name, about } of level.items) for (const words of [name, about]) if (typeof words === 'string') expect(english).toHaveProperty([words]);
    }
  });

  it('has every setting once', () => {
    const settings = linesOf(menuOf(facts)).flatMap(({ item }) => (item.kind === 'setting' ? [item.setting] : []));
    expect(settings.sort()).toEqual([...everySetting].sort());
  });

  it('leaves out what does not exist, with the groups that would be empty', () => {
    const ways = waysOf(menuOf({ ...facts, runs: climbs, hasTraining: false, settings: new Set<SettingId>(['sound']) }));
    expect(ways).toContain('play/arcade/climb');
    expect(ways.filter((way) => /sprint|training|evolution|image|language/.test(way))).toEqual([]);
    expect(ways).toContain('system/settings/audio/sound');
  });

  it('is the same list of settings over a run', () => {
    const settings = linesOf(settingsOf(everySetting)).flatMap(({ item }) => (item.kind === 'setting' ? [item.setting] : []));
    expect(settings.sort()).toEqual([...everySetting].sort());
  });

  it('starts instead of going on when nothing was played', () => {
    const [first] = menuOf({ ...facts, hasPlayed: false }).items;
    expect(first).toMatchObject({ id: 'again', name: 'menu.begin', scenario: easiest });
  });
});

describe('the place in the menu', () => {
  const root = menuOf(facts);

  it('goes in and comes back to every line', () => {
    for (const { way, item } of linesOf(root)) {
      const spot = spotAt(root, way);
      expect(spot.item).toBe(item);
      expect(spot.level.items[spot.at]).toBe(item);
      expect(spot.levels).toHaveLength(way.length);
      const inside = enter(spot, []);
      if (item.kind === 'level') expect(goUp(inside)).toEqual(way);
      else expect(inside).toEqual(way);
    }
    expect(goUp(['play'])).toEqual(['play']);
    expect(markOn(['play', 'arcade'], 'training')).toEqual(['play', 'training']);
  });

  it('goes in on what was played last', () => {
    const last = sprints[2]?.id ?? '';
    expect(enter(spotAt(root, ['play', 'arcade', 'sprint']), [easiest.id, last]).at(-1)).toBe(last);
    expect(enter(spotAt(root, ['play', 'arcade', 'sprint']), ['gone', null]).at(-1)).toBe(sprints[0]?.id);
  });

  it.each([
    [[], ['again']],
    [['gone', 'climb'], ['again']],
    [['system', 'settings', 'image', 'gone'], ['system', 'settings', 'image', 'theme']],
    [['again', 'deeper'], ['again']],
  ])('goes from %j, which does not exist, to %j', (place, found) => {
    expect(spotAt(root, place).place).toEqual(found);
  });
});

describe('a setting', () => {
  const options = (value: string, isScale = false) => {
    const set = vi.fn<(id: string) => void>();
    return { set, setting: { kind: 'options', isScale, value, set, options: ['a', 'b', 'c'].map((id) => ({ id, name: id })) } satisfies Setting };
  };

  it('goes around, and a scale stops at its ends', () => {
    for (const [value, by, isScale, expected] of [
      ['a', 1, false, 'b'],
      ['c', 1, false, 'a'],
      ['a', -1, false, 'c'],
      ['b', 1, true, 'c'],
      ['c', 1, true, undefined],
      ['a', -1, true, undefined],
    ] as const) {
      const { set, setting } = options(value, isScale);
      step(setting, by);
      expect(set.mock.calls).toEqual(expected === undefined ? [] : [[expected]]);
    }
  });

  it('is on to the left and off to the right, and changes with Enter', () => {
    const set = vi.fn<(isOn: boolean) => void>();
    const setting: Setting = { kind: 'switch', isOn: true, set };
    step(setting, -1);
    step(setting, 1);
    advance(setting);
    expect(set.mock.calls).toEqual([[true], [false], [false]]);
  });
});

describe('a drawing of the menu, as docs/visual-language.md says', () => {
  const drawings: [string, Bars][] = [
    ...Object.entries(bars),
    ['records, none', recordBars([false, false, false])],
    ['records, some', recordBars([true, false, true])],
    ['records, all', recordBars([true, true, true])],
    ['languages', languageBars(['pt-BR', 'en'], 'en')],
  ];

  it.each(drawings)('%s has one red bar, and none is heavy, out of its lane or over the menu', (_, { way, lanes }) => {
    const pieces = lanes.flat();
    expect(pieces.filter(([, , state]) => state === 'here')).toHaveLength(1);
    expect(lanes.length).toBeGreaterThanOrEqual(6);
    expect(lanes.length).toBeLessThanOrEqual(14);
    for (const lane of lanes) {
      let end = -Infinity;
      for (const [from, to] of lane) {
        expect(from).toBeGreaterThan(end);
        expect(to).toBeGreaterThan(from);
        end = to;
      }
    }
    if (way === 'across') {
      expect(Math.min(...pieces.map(([from]) => from))).toBeGreaterThanOrEqual(0);
      expect(Math.max(...pieces.map(([, to]) => to))).toBeLessThanOrEqual(100);
    }
  });

  it('tells the truth about the records', () => {
    const states = (hasRecord: boolean[]) => recordBars(hasRecord).lanes.flat().map(([, , state]) => state);
    expect(states([true, false, false])).toEqual(['done', 'here', 'open']);
    expect(states([true, true])).toEqual(['done', 'here']);
  });
});
