import type { ScenarioRules } from '../scenario/format';

type Scoring = ScenarioRules['scoring'];

export interface Hit {
  /** The points of the rung, or of the level in a run without rungs. */
  points: number;
  /** The reference time of the same rung or level. */
  refMs: number;
  /** From the question appearing to Enter. A fraction of a millisecond is rounded first. */
  latencyMs: number;
  /** Hits in a row, this one included: with `every: 5`, the 5th hit already has the first step. */
  streak: number;
}

/**
 * Points of the rung or level × speed × streak. The multipliers are whole hundredths, so the product is
 * exact and is rounded only once, at the end. Every rounding here sends a half up.
 */
export function hitPoints(scoring: Scoring, hit: Hit): number {
  const product = hit.points * speedHundredths(scoring.speed, hit) * streakHundredths(scoring.streak, hit.streak);
  return divideRounded(product, 100 * 100);
}

/** Whether the hit was fast enough for the highest speed. */
export function hasFullSpeed({ speed }: Pick<Scoring, 'speed'>, { refMs, latencyMs }: Pick<Hit, 'refMs' | 'latencyMs'>): boolean {
  return Math.round(latencyMs) * 100 <= refMs * hundredths(speed.fullAt);
}

export interface RunTotal {
  /** The sum of the points of every hit. */
  points: number;
  hits: number;
  mistakes: number;
}

/**
 * The points to add at the end of a run, apart from the total so a screen can show them apart.
 * Only the highest bonus reached counts. A run without answers has none.
 */
export function endBonus({ accuracy }: Scoring, { points, hits, mistakes }: RunTotal): number {
  const answered = hits + mistakes;
  if (answered === 0) return 0;
  // The format keeps the list in rising order, so the last one reached is the highest.
  const reached = accuracy.findLast(({ from }) => hits * 100 >= hundredths(from) * answered);
  if (reached === undefined) return 0;
  const bonus = hundredths(reached.bonus);
  // A total has no ceiling. Whole hundreds need no division, which keeps the product small.
  const rest = points % 100;
  return ((points - rest) / 100) * bonus + divideRounded(rest * bonus, 100);
}

/** `max` until `fullAt` of the reference time, then a straight line down to `min` at the reference time. */
function speedHundredths(speed: Scoring['speed'], hit: Hit): number {
  const { refMs, latencyMs } = hit;
  const min = hundredths(speed.min);
  const max = hundredths(speed.max);
  const fullAt = hundredths(speed.fullAt);
  // In hundredths of a millisecond, because `fullAt` of the reference time may not be a whole one.
  const fullUntil = refMs * fullAt;
  const reference = refMs * 100;
  const latency = Math.round(latencyMs) * 100;
  if (hasFullSpeed({ speed }, hit)) return max;
  if (latency >= reference) return min;
  return min + divideRounded((max - min) * (reference - latency), reference - fullUntil);
}

function streakHundredths({ every, step, max }: Scoring['streak'], streak: number): number {
  return Math.min(100 + Math.floor(streak / every) * hundredths(step), hundredths(max));
}

/** The format only accepts whole hundredths, so this undoes the fraction: 0.29 * 100 is 28.999999999999996. */
function hundredths(value: number): number {
  return Math.round(value * 100);
}

/** Divides whole numbers and rounds a half up. The remainder is exact, a quotient with a fraction is not. */
function divideRounded(dividend: number, divisor: number): number {
  const remainder = dividend % divisor;
  const whole = (dividend - remainder) / divisor;
  return remainder * 2 >= divisor ? whole + 1 : whole;
}
