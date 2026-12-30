/** A number with a name of its own, that rises in the water. */
export interface Constant {
  symbol: string;
  /** `null` for i, which has no size to compare: multiplying by it is a quarter of a turn. */
  value: number | null;
}

export const constants: readonly Constant[] = [
  { symbol: 'π', value: Math.PI },
  { symbol: 'φ', value: 1.618034 },
  { symbol: 'e', value: Math.E },
  { symbol: 'τ', value: 2 * Math.PI },
  { symbol: '√2', value: Math.SQRT2 },
  // Euler and Mascheroni.
  { symbol: 'γ', value: 0.577216 },
  { symbol: 'i', value: null },
  // Bernstein.
  { symbol: 'β', value: 0.280169 },
  // Feigenbaum.
  { symbol: 'δ', value: 4.669201 },
  // Omega times e to the omega is 1.
  { symbol: 'Ω', value: 0.567143 },
  // Conway.
  { symbol: 'λ', value: 1.303577 },
];

/** How long one climb takes, from under the screen to over it. */
export const climbSeconds = 30;

export interface Floating {
  constant: Constant;
  /** The same lane gets another number on the next climb. */
  lane: number;
  climb: number;
  /** From 0, under the screen, to 1, over it. */
  height: number;
  /** From 0 to 1, where the lane is across the stripe. */
  across: number;
  /** From -1 to 1, to each side of the lane. */
  sway: number;
  /** From -1 to 1. */
  breath: number;
  /** In radians. */
  turn: number;
  /** From 0, the smallest and quietest, to 1. */
  size: number;
}

const fraction = (value: number) => value - Math.floor(value);
const circle = 2 * Math.PI;

/** How far to each side the number is, at that height: as many swings in one climb as its value. */
export function swayAt({ value }: Constant, height: number): number {
  return value === null ? 0 : Math.sin(circle * value * height);
}

/** Every number on the screen. The same second always gives the same picture. */
export function floatingAt(seconds: number, lanes: number): Floating[] {
  return Array.from({ length: lanes }, (_, lane) => {
    const climbs = fraction(lane * 0.382 + 0.07) + seconds / climbSeconds;
    const climb = Math.floor(climbs);
    const height = climbs - climb;
    const constant = constants[(lane + climb * 5) % constants.length] as Constant;
    const { value } = constant;
    // Four quarters in one climb, each one fast and then a rest.
    const quarter = Math.min(4, Math.floor(height * 5) + (1 - (1 - Math.min(1, fraction(height * 5) * 5)) ** 3)) - 1;
    return {
      constant,
      lane,
      climb,
      height,
      across: fraction(lane * 0.618 + 0.12 + climb * 0.618),
      sway: swayAt(constant, height),
      breath: value === null ? 0 : Math.sin(2 * circle * value * height),
      turn: value === null ? (-quarter * Math.PI) / 2 : Math.cos(circle * value * height) * 0.13 * Math.min(1, value),
      size: fraction(lane * 0.755 + 0.3),
    };
  });
}
