import type { Prompt } from '../../core/engine/question';
import type { ShownNumber } from './keeping';

export interface Stop {
  value: number;
  /** `null` in a number of the question, which nobody takes off. */
  id: number | null;
  /** From 0, the start of the line, to 1. */
  at: number;
}

/** The two numbers of a question and four kept ones fit from side to side. */
export const stopGap = 0.2;

/** Every number on the line, from the smallest. It compares them and works nothing out. */
export function lineStops(prompt: Prompt, kept: readonly ShownNumber[]): Stop[] {
  const numbers = [
    ...endsOf(prompt).map((value) => ({ value, id: null })),
    ...kept.map(({ value, id }) => ({ value, id })),
  ].sort((a, b) => a.value - b.value);
  const places = spread(numbers.map(({ value }) => value));
  return numbers.map((number, i) => ({ ...number, at: places[i] ?? 0 }));
}

/**
 * The walk in the order the person kept the numbers, as pairs of stops. A number of the question where it
 * does not start stays apart: 52 − 7 by 50 and 45 never goes through 7.
 */
export function lineJumps(prompt: Prompt, stops: readonly Stop[]): [from: Stop, to: Stop][] {
  const kept = stops.filter(({ id }) => id !== null).sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  const [first] = kept;
  if (first === undefined) return [];
  const start = stops
    .filter(({ id, value }) => id === null && startsOf(prompt).includes(value))
    // The nearer one, and the first number of the question when both are as near.
    .sort((a, b) => Math.abs(a.value - first.value) - Math.abs(b.value - first.value) || b.value - a.value)[0];
  const walk = start === undefined ? kept : [start, ...kept];
  return walk.slice(1).flatMap((to, i) => {
    const from = walk[i];
    return from === undefined ? [] : [[from, to]];
  });
}

/** A division goes up to its first number. A subtraction can go down from the first or up from the second. */
function startsOf(prompt: Prompt): number[] {
  return prompt.kind === 'operation' && prompt.operator === 'divide' ? [0] : endsOf(prompt);
}

/** Where the walk can start and end. A product starts from zero, because its numbers are not on the way. */
function endsOf(prompt: Prompt): number[] {
  if (prompt.kind === 'chain') return [0];
  const { operator, left, right } = prompt;
  switch (operator) {
    case 'add':
      return [left];
    case 'subtract':
      return [right, left];
    case 'multiply':
      return [0];
    case 'divide':
      return [0, left];
  }
}

/** At the distance the numbers have, but never so near that one covers another. `values` goes up. */
export function spread(values: readonly number[]): number[] {
  const first = values[0] ?? 0;
  const size = (values.at(-1) ?? 0) - first || 1;
  const places = values.map((value) => (value - first) / size);
  for (let i = 1; i < places.length; i += 1) places[i] = Math.max(places[i] ?? 0, (places[i - 1] ?? 0) + stopGap);
  let limit = 1;
  for (let i = places.length - 1; i >= 0; i -= 1) {
    places[i] = Math.min(places[i] ?? 0, limit);
    limit = (places[i] ?? 0) - stopGap;
  }
  return places;
}
