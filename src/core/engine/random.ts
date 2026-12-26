/** Draws from a seed. The same seed gives the same draws in any browser. */
export interface Random {
  /** A whole number from `min` to `max`, both included. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
}

// Only exact integer arithmetic, so there is nothing to round.
// Math.sin and similar may differ in the last digit from one browser to another.
export function createRandom(seed: string): Random {
  let state = hash(seed);

  // Mulberry32, a public domain generator.
  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return (mixed ^ (mixed >>> 14)) >>> 0;
  }

  function int(min: number, max: number): number {
    return min + (next() % (max - min + 1));
  }

  function pick<T>(items: readonly T[]): T {
    const item = items[int(0, items.length - 1)];
    if (item === undefined) throw new Error('There is nothing to pick from');
    return item;
  }

  return { int, pick };
}

/** FNV-1a over the UTF-16 units of the text. */
function hash(text: string): number {
  let result = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) result = Math.imul(result ^ text.charCodeAt(i), 0x01000193);
  return result;
}
