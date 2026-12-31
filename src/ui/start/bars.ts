/**
 * The drawings of the menu, in the bars of the staircase and of the ladder. What a bar may be is in
 * docs/visual-language.md, and tests/menu.test.ts holds each drawing to it.
 *
 * Each lane has its pieces, from one place to another in hundredths of the drawing. In `up`, less than 0 goes under
 * the edge of the screen, and more than 100 over it.
 */
export type State = 'done' | 'here' | 'open';
export type Piece = readonly [from: number, to: number, state?: State];
export interface Bars {
  /** `up`: the lanes stand side by side, from the left. `across`: they lie on each other, from the top. */
  way: 'up' | 'across';
  lanes: readonly (readonly Piece[])[];
}

/** Past the edge of the screen, at any size */
const under = -60;
const over = 160;

const up = (...lanes: Piece[]): Bars => ({ way: 'up', lanes: lanes.map((piece) => [piece]) });
const across = (...lanes: Piece[]): Bars => ({ way: 'across', lanes: lanes.map((piece) => [piece]) });
/** How far a setting is, and what is left */
const slider = (to: number, state: State = 'done'): Piece[] => [
  [0, to, state],
  [to + 2, 100, 'open'],
];

export const bars = {
  /** The sign to play */
  play: up([0, 100], [8, 92], [16, 84], [24, 76], [32, 68], [40, 60, 'here']),
  /** A podium */
  arcade: up([under, 50], [under, 58], [under, 66], [under, 84], [under, 94, 'here'], [under, 84], [under, 42, 'open'], [under, 34, 'open'], [under, 26, 'open']),
  /** The ladder of the levels, and the ones where the test stops to look for yours */
  test: across(
    ...[0, 1, 2].map((): Piece => [0, 60, 'open']),
    [0, 60],
    ...[0, 1].map((): Piece => [0, 60, 'open']),
    [0, 78, 'here'],
    [0, 60, 'open'],
    [0, 60],
    ...[0, 1, 2, 3].map((): Piece => [0, 60, 'open']),
    [0, 60],
  ),
  /** A menu, with its mark */
  system: across([0, 40, 'open'], [0, 52, 'open'], [0, 64], [0, 100, 'here'], [0, 76], [0, 64], [0, 52, 'open'], [0, 40, 'open']),
  settings: { way: 'across', lanes: [slider(34), slider(58), slider(46), slider(78, 'here'), slider(26), slider(64), slider(40)] },
  /** The bars that test a screen */
  image: up([under, over], [under, over], [under, over], [under, over, 'here'], [under, over, 'open'], [under, over, 'open'], [under, over, 'open']),
  audio: up([under, 22], [under, 40], [under, 58], [under, 36], [under, 50], [under, 78, 'here'], [under, 54], [under, 34], [under, 46, 'open'], [under, 28, 'open'], [under, 16, 'open']),
  /** The runs of many days, up to today */
  history: up(...[14, 26, 20, 38, 30, 46, 40, 56, 48, 64].map((to): Piece => [under, to]), [under, 78, 'here'], [under, 86, 'open'], [under, 94, 'open']),
  /** From here up, and from above down to here */
  export: up([under, 28, 'open'], [under, 46], [under, 64], [under, 88, 'here'], [under, 64], [under, 46], [under, 28, 'open']),
  import: up([72, over, 'open'], [54, over], [36, over], [12, over, 'here'], [36, over], [54, over], [72, over, 'open']),
  /** A hand on each side, and the bead that is worth 5 in red */
  pad: { way: 'up', lanes: [[[under, 28]], [[under, 40]], [[under, 52]], [[under, 64]], [[under, 90, 'here']], [], [[under, 76, 'open']], [[under, 64]], [[under, 52]], [[under, 40]], [[under, 28]]] },
  /** They roll up the screen. */
  credits: across([28, 72], [12, 88, 'here'], [22, 78], [34, 66], [8, 92], [26, 74], [18, 82, 'open'], [32, 68, 'open'], [14, 86, 'open']),
} as const satisfies Record<string, Bars>;

export type BarsName = keyof typeof bars;

const underThePlate: readonly Piece[][] = [[], [], [], []];

/** The runs with a record are full, and the next one to set is the one in red. */
export function recordBars(hasRecord: readonly boolean[]): Bars {
  const next = hasRecord.includes(false) ? hasRecord.indexOf(false) : hasRecord.length - 1;
  return { way: 'across', lanes: [...underThePlate, ...hasRecord.map((has, i): Piece[] => (i === next ? [[0, 100, 'here']] : [[0, 80, has ? 'done' : 'open']]))] };
}

export function languageBars(ids: readonly string[], chosen: string): Bars {
  return { way: 'across', lanes: [...underThePlate, ...ids.map((id): Piece[] => (id === chosen ? [[0, 100, 'here']] : [[0, 80, 'open']]))] };
}
