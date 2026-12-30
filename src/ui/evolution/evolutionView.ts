import type { SkillTag } from '../../core/engine/question';
import { enoughAnswers, type Evolution, type LevelEvolution, type LevelStanding, type LevelWeek } from '../../core/telemetry/evolution';
import type { ScreenText } from '../screenText';
import { secondsOf } from '../training/trainingView';

/** A column of the tide. `sign` is what a narrow screen shows instead of the name. */
const areas = [
  { id: 'add', prefix: 'add_', sign: '+' },
  { id: 'subtract', prefix: 'sub_', sign: '−' },
  { id: 'tables', prefix: 'mul_table_', sign: '2×3' },
  { id: 'multiply', prefix: 'mul_', sign: '23×4' },
  { id: 'divide', prefix: 'div_', sign: '÷' },
  { id: 'chain', prefix: 'chain_', sign: '1+2−3' },
] as const;

type AreaId = (typeof areas)[number]['id'];

/** The tables come before the other products, whose name starts the same way. */
export function areaOf(skill: SkillTag): AreaId | undefined {
  return areas.find(({ prefix }) => skill.startsWith(prefix))?.id;
}

/** The levels of each area, the first of the track at the bottom. An area without any is left out. */
export function columnsOf<Level extends { skill: SkillTag }>(levels: readonly Level[]) {
  return areas
    .map(({ id, sign }) => ({ id, sign, levels: levels.filter(({ skill }) => areaOf(skill) === id) }))
    .filter((column) => column.levels.length > 0);
}

/** How a level is drawn. */
type LevelState = 'here' | 'mastered' | 'tested' | 'open';

export function stateOf({ isCurrent, isMastered, passedTest }: LevelStanding): LevelState {
  if (isCurrent) return 'here';
  if (isMastered) return 'mastered';
  return passedTest ? 'tested' : 'open';
}

/** What the person knows about a level, in words: the color of its block is never alone. */
export function statusOf(level: LevelEvolution, { toRise, levels }: Evolution): ScreenText[] {
  const { inTime, needed, window } = toRise;
  const isLast = level.number === levels.length;
  const place: ScreenText[] = [];
  if (level.isCurrent) place.push({ key: 'evolution.here' });
  if (level.isMastered) place.push({ key: 'evolution.mastered' });
  else if (!level.isCurrent) place.push({ key: level.passedTest ? 'evolution.tested' : 'evolution.open' });
  // Also of a level mastered before, to which the person fell back. After the last one there is nowhere to rise.
  if (level.isCurrent && !(isLast && level.isMastered)) {
    place.push({ key: isLast ? 'evolution.toMaster' : 'evolution.toRise', values: { hits: inTime, window, needed } });
  }
  return level.reviewIn === null ? place : [...place, reviewText(level.reviewIn)];
}

function reviewText(days: number): ScreenText {
  if (days <= 0) return { key: 'evolution.reviewToday' };
  return days === 1 ? { key: 'evolution.reviewTomorrow' } : { key: 'evolution.reviewInDays', values: { days } };
}

export function weekText(index: number, { length }: readonly unknown[]): ScreenText {
  const weeks = length - 1 - index;
  if (weeks === 0) return { key: 'evolution.thisWeek' };
  return weeks === 1 ? { key: 'evolution.oneWeekAgo' } : { key: 'evolution.weeksAgo', values: { weeks } };
}

export type Metric = 'time' | 'accuracy';

interface ChartPoint {
  /** In `weeks`. */
  week: number;
  /** Seconds, or percent. */
  value: number;
  /** From 0 to 1, from the left and from the bottom. */
  x: number;
  y: number;
}

export interface Chart {
  points: ChartPoint[];
  /** The highest value of the scale, which starts at zero. */
  max: number;
  /** The target time, on the same scale. The accuracy has none. */
  target: number | null;
}

/** `null` with fewer than two weeks to join. The line goes over a week without a point. */
export function chartOf({ weeks, targetMs }: Pick<LevelEvolution, 'weeks' | 'targetMs'>, metric: Metric): Chart | null {
  const values = weeks.flatMap((week, index) => {
    const value = valueOf(week, metric);
    return value === null ? [] : [{ week: index, value }];
  });
  const [first] = values;
  if (first === undefined || values.length < 2) return null;
  const target = secondsOf(targetMs);
  const max = metric === 'accuracy' ? 100 : Math.max(target, ...values.map(({ value }) => value)) * 1.15;
  const width = weeks.length - 1 - first.week;
  return {
    points: values.map(({ week, value }) => ({ week, value, x: (week - first.week) / width, y: value / max })),
    max,
    target: metric === 'accuracy' ? null : target / max,
  };
}

function valueOf({ typicalMs, percent }: LevelWeek, metric: Metric): number | null {
  if (metric === 'accuracy') return percent;
  return typicalMs === null ? null : secondsOf(typicalMs);
}

/** What is missing for a chart to appear. */
export function missingText({ answered, weeks, measuredIn }: LevelEvolution, metric: Metric): ScreenText {
  if (answered === 0) return { key: 'evolution.noAnswers' };
  if (weeks.every(({ answers }) => answers === 0)) return { key: 'evolution.oldAnswers', values: { weeks: weeks.length } };
  if (measuredIn === null) return { key: 'evolution.fewToMeasure', values: { answers: enoughAnswers } };
  return { key: metric === 'time' ? 'evolution.fewHits' : 'evolution.fewAnswers', values: { answers: enoughAnswers } };
}

/** Where an arrow goes from a block: up and down in its column, and to the sides at the same height. */
export function besideOf(columns: readonly { levels: readonly { skill: SkillTag }[] }[], from: SkillTag, key: string): SkillTag | undefined {
  const at = columns.findIndex(({ levels }) => levels.some(({ skill }) => skill === from));
  const height = columns[at]?.levels.findIndex(({ skill }) => skill === from) ?? 0;
  const up = { ArrowUp: 1, ArrowDown: -1 }[key];
  if (up !== undefined) return columns[at]?.levels[height + up]?.skill;
  const levels = columns[at + ({ ArrowRight: 1, ArrowLeft: -1 }[key] ?? NaN)]?.levels;
  return levels?.[Math.min(height, levels.length - 1)]?.skill;
}
