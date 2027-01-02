import type { ClimbScenario, Scenario, SprintScenario } from '../../core/scenario/loadScenario';
import type { LocalizedText, MessageKey } from '../i18n/translator';
import type { BarsName } from './bars';

/**
 * The whole menu of the game. To add, move or take out something, change this list: the screens, the keys and the
 * way back come from it (docs/adr/0038). A name is the text `menu.<id>`, and what it says is `menu.<id>.about`.
 */
const menu: readonly Entry[] = [
  { id: 'again' },
  {
    id: 'play',
    drawing: 'play',
    items: [
      { id: 'arcade', drawing: 'arcade', items: [{ id: 'climb', runs: 'climb' }, { id: 'sprint', runs: 'sprint' }] },
      { id: 'training', drawing: 'training', items: [{ id: 'train', opens: 'training', drawing: 'training' }, { id: 'test', opens: 'test', drawing: 'test' }] },
    ],
  },
  { id: 'evolution', drawing: 'tide', items: [{ id: 'levels', opens: 'levels', drawing: 'tide' }, { id: 'records', opens: 'records', drawing: 'records' }] },
  {
    id: 'system',
    drawing: 'system',
    items: [
      {
        id: 'settings',
        drawing: 'settings',
        items: [
          {
            id: 'image',
            drawing: 'image',
            items: [{ setting: 'theme' }, { setting: 'tilt' }, { setting: 'pace' }, { setting: 'waterInQuestions' }, { setting: 'constantsInQuestions' }],
          },
          { id: 'audio', drawing: 'audio', items: [{ setting: 'sound' }, { setting: 'music' }, { setting: 'volume' }] },
          { id: 'language', drawing: 'languages', items: [{ setting: 'locale' }] },
          { id: 'pad', drawing: 'pad', items: [{ setting: 'padWay' }, { setting: 'padGuide' }, { setting: 'padSize' }] },
        ],
      },
      { id: 'history', drawing: 'history', items: [{ id: 'export', does: 'export', drawing: 'export' }, { id: 'import', does: 'import', drawing: 'import' }] },
      { id: 'credits', opens: 'credits', drawing: 'credits' },
    ],
  },
];

/** The words of each setting. What it can be is in useSettings.ts. */
const settingTexts = {
  theme: ['theme.label', 'theme.about'],
  tilt: ['tilt.label', 'tilt.about'],
  pace: ['motion.label', 'motion.about'],
  waterInQuestions: ['motion.water', 'motion.waterAbout'],
  constantsInQuestions: ['motion.constants', 'motion.constantsAbout'],
  sound: ['sound.label', 'sound.about'],
  music: ['music.label', 'music.about'],
  volume: ['music.volume', 'music.volumeAbout'],
  locale: ['language.label', 'language.about'],
  padWay: ['pad.way', 'pad.wayAbout'],
  padGuide: ['pad.guide', 'pad.guideAbout'],
  padSize: ['pad.size', 'pad.sizeAbout'],
} as const satisfies Record<string, readonly [MessageKey, MessageKey]>;

export type SettingId = keyof typeof settingTexts;
/** The screens that the menu opens, besides a run. */
export type ScreenName = 'training' | 'test' | 'levels' | 'records' | 'credits';
/** What it does without leaving the menu. */
export type Task = 'export' | 'import';
/** The others are drawn with what the person has done or chosen. */
export type Drawing = BarsName | 'tide' | 'training' | 'records' | 'languages';

type TextId<Key> = Key extends `menu.${infer Id}.about` ? Id : never;
type Named = { id: TextId<MessageKey>; drawing?: Drawing };
type Entry =
  | (Named & ({ items: readonly Entry[] } | { opens: ScreenName } | { does: Task } | { runs: 'climb' | 'sprint' }))
  | { id: 'again' }
  | { setting: SettingId };

/** A text of the screens, or the one that a scenario brings. */
export type Words = MessageKey | LocalizedText;

interface Shown {
  id: string;
  name: Words;
  about: Words;
  /** A scenario is drawn by its own scene. */
  drawing?: Drawing | Scenario | undefined;
}
export type Level = Shown & { kind: 'level'; items: readonly MenuItem[] };
export type MenuItem =
  | Level
  | (Shown & { kind: 'run'; scenario: Scenario })
  | (Shown & { kind: 'screen'; screen: ScreenName })
  | (Shown & { kind: 'task'; task: Task })
  | (Shown & { kind: 'setting'; setting: SettingId });

export interface MenuFacts {
  runs: readonly (ClimbScenario | SprintScenario)[];
  hasTraining: boolean;
  /** What the first line plays. Without it, there is no such line. */
  last?: Scenario;
  /** False on the first visit, when there is nothing to go on with. */
  hasPlayed: boolean;
  /** The ones that exist now: without bands on the screen, there is no angle to choose. */
  settings: ReadonlySet<SettingId>;
}

const needTraining: readonly string[] = ['training', 'evolution'];

/** What can be chosen now. A group without anything inside is not there. */
export function menuOf(facts: MenuFacts): Level {
  const show = (entry: Entry): MenuItem[] => {
    if ('setting' in entry) {
      const { setting } = entry;
      const [name, about] = settingTexts[setting];
      return facts.settings.has(setting) ? [{ kind: 'setting', id: setting, setting, name, about }] : [];
    }
    if (entry.id === 'again') return facts.last === undefined ? [] : [runOf(facts.last, { id: 'again', name: facts.hasPlayed ? 'menu.again' : 'menu.begin' })];
    if (needTraining.includes(entry.id) && !facts.hasTraining) return [];
    const shown: Shown = { id: entry.id, name: `menu.${entry.id}`, about: `menu.${entry.id}.about`, drawing: entry.drawing };
    if ('opens' in entry) return [{ ...shown, kind: 'screen', screen: entry.opens }];
    if ('does' in entry) return [{ ...shown, kind: 'task', task: entry.does }];
    const runs = 'runs' in entry ? facts.runs.filter(({ run }) => run === entry.runs) : [];
    const items = 'runs' in entry ? runs.map((run) => runOf(run)) : entry.items.flatMap(show);
    return items.length === 0 ? [] : [{ ...shown, drawing: entry.drawing ?? runs[0], kind: 'level', items }];
  };
  return { kind: 'level', id: 'root', name: 'app.name', about: 'app.name', items: menu.flatMap(show) };
}

function runOf(scenario: Scenario, { id = scenario.id, name = scenario.name }: { id?: string; name?: Words } = {}): MenuItem {
  return { kind: 'run', id, name, about: scenario.description, drawing: scenario, scenario };
}

/** Only the level of the settings, for who is in the middle of a run. */
export function settingsOf(settings: MenuFacts['settings']): Level {
  const inSystem = menuOf({ runs: [], hasTraining: false, hasPlayed: true, settings }).items.flatMap((item) => (item.kind === 'level' ? item.items : []));
  const found = inSystem.find((item): item is Level => item.kind === 'level' && item.id === 'settings');
  if (found === undefined) throw new Error('The menu has no settings');
  return found;
}

/** The way from the first level to the line with the mark, by the ids. The last one is the line. */
export type Place = readonly string[];

export interface Spot {
  /** From the first level to the one on the screen. */
  levels: readonly [Level, ...Level[]];
  level: Level;
  at: number;
  item: MenuItem;
  /** The same, or the nearest one that exists: a setting can go away with the theme. */
  place: Place;
}

export function spotAt(root: Level, place: Place): Spot {
  const levels: [Level, ...Level[]] = [root];
  let level = root;
  const way: string[] = [];
  for (const [depth, id] of place.entries()) {
    const at = level.items.findIndex((item) => item.id === id);
    const item = level.items[at];
    if (item === undefined) break;
    if (depth === place.length - 1) return { levels, level, at, item, place };
    if (item.kind !== 'level') break;
    way.push(id);
    levels.push(item);
    level = item;
  }
  const [first] = level.items;
  if (first === undefined) throw new Error('A level of the menu is empty');
  return { levels, level, at: 0, item: first, place: [...way, first.id] };
}

/** Inside a level, the mark starts on what was played last, or on the first line. */
export function enter({ item, place }: Spot, played: readonly (string | null)[]): Place {
  if (item.kind !== 'level') return place;
  const inside = item.items.find(({ id }) => played.includes(id)) ?? item.items[0];
  return inside === undefined ? place : [...place, inside.id];
}

/** The level before, with the mark on what was open. */
export const goUp = (place: Place): Place => (place.length > 1 ? place.slice(0, -1) : place);

export const markOn = (place: Place, id: string): Place => [...place.slice(0, -1), id];
