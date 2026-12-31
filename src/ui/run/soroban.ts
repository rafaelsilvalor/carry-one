import type { PadButton } from '../navigation/pad';

/** What a button of the pad gives in the soroban: 1 to 4, or the bead that is worth 5. */
const beads: Partial<Record<PadButton, { side: Side; bead: 1 | 2 | 3 | 4 | 5 }>> = {
  left: { side: 'left', bead: 1 },
  up: { side: 'left', bead: 2 },
  right: { side: 'left', bead: 3 },
  down: { side: 'left', bead: 4 },
  lb: { side: 'left', bead: 5 },
  x: { side: 'right', bead: 1 },
  y: { side: 'right', bead: 2 },
  b: { side: 'right', bead: 3 },
  a: { side: 'right', bead: 4 },
  rb: { side: 'right', bead: 5 },
};
export type Side = 'left' | 'right';
/** While it is held, the left hand makes the hundreds. A quick press alone says "thousand". */
export const higher: PadButton = 'lt';
/** Longer than this, the person was going to make the hundreds and gave up. */
const quickMs = 300;

/** A digit that is still being made. */
interface Hand {
  unit: number;
  hasFive: boolean;
  /** 0 is the units. */
  place: number;
  /** What was in its place, to give back if the hand turns out to be for the hundreds. */
  before: number;
}
export interface Hands {
  left?: Hand;
  right?: Hand;
  /** When `higher` went down, until the left hand uses it. */
  thousandFrom?: number;
}

export interface Change {
  pressed: readonly PadButton[];
  /** After the change. */
  held: ReadonlySet<PadButton>;
  /** In milliseconds. */
  at: number;
}

/**
 * The number after a change in the buttons. Each hand makes one digit, with the buttons it holds together, and never
 * adds to what was there: with sums, 40, 7, 30 and 8 would answer 47 + 38 without a calculation (docs/adr/0039).
 */
export function strike(hands: Hands, typed: string, { pressed, held, at }: Change): { hands: Hands; typed: string } {
  const next: Hands = {};
  // Only when every button of the hand is up, or two that leave a little apart would be two digits.
  for (const side of ['left', 'right'] as const) {
    const hand = hands[side];
    if (hand !== undefined && [...held].some((button) => !pressed.includes(button) && beads[button]?.side === side)) next[side] = hand;
  }
  const isHigh = held.has(higher);
  if (isHigh && hands.thousandFrom !== undefined) next.thousandFrom = hands.thousandFrom;
  // As in "nine thousand": what is written goes three places up, and the rest comes after.
  if (!isHigh && hands.thousandFrom !== undefined && at - hands.thousandFrom <= quickMs && typed.length === 1) typed += '000';

  if (pressed.includes(higher)) {
    // The trigger and the hand never arrive together.
    if (next.left === undefined) next.thousandFrom = at;
    else {
      typed = withDigit(typed, next.left.place, next.left.before);
      next.left = { ...next.left, place: 2, before: digitAt(typed, 2) };
      typed = withDigit(typed, 2, digitOf(next.left));
    }
  }
  for (const button of pressed) {
    const found = beads[button];
    if (found === undefined) continue;
    const { side, bead } = found;
    const place = side === 'right' ? 0 : isHigh ? 2 : 1;
    const hand = next[side] ?? { unit: 0, hasFive: false, place, before: digitAt(typed, place) };
    const made = bead === 5 ? { ...hand, hasFive: true } : { ...hand, unit: bead };
    next[side] = made;
    if (side === 'left') delete next.thousandFrom;
    typed = withDigit(typed, made.place, digitOf(made));
  }
  return { hands: next, typed };
}

const digitOf = ({ unit, hasFive }: Hand) => unit + (hasFive ? 5 : 0);
const digitAt = (typed: string, place: number) => Number(typed.at(-1 - place) ?? 0);

function withDigit(typed: string, place: number, digit: number): string {
  const number = Number(typed) + (digit - digitAt(typed, place)) * 10 ** place;
  return number === 0 ? '' : String(number);
}
