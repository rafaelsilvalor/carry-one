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
/** While it is held, both hands are two places up: thousands and hundreds, and not tens and units. */
export const higher: PadButton = 'lt';
const placeOf: Record<Side, number> = { left: 1, right: 0 };

/** A digit that is still being made. */
interface Hand {
  unit: number;
  hasFive: boolean;
  /** 0 is the units. */
  place: number;
  /** What was in its place, to give back if the hand turns out to be two places up. */
  before: number;
}
export type Hands = Partial<Record<Side, Hand>>;

export interface Change {
  pressed: readonly PadButton[];
  /** After the change. */
  held: ReadonlySet<PadButton>;
}

/**
 * The number after a change in the buttons. Each hand makes one digit, with the buttons it holds together, and never
 * adds to what was there: with sums, 40, 7, 30 and 8 would answer 47 + 38 without a calculation (docs/adr/0039).
 */
export function strike(hands: Hands, typed: string, { pressed, held }: Change): { hands: Hands; typed: string } {
  const next: Hands = {};
  for (const side of ['left', 'right'] as const) {
    const hand = hands[side];
    // Only when every button of the hand is up, or two that leave a little apart would be two digits.
    if (hand === undefined || ![...held].some((button) => !pressed.includes(button) && beads[button]?.side === side)) continue;
    next[side] = hand;
    // The trigger and the hands never arrive together.
    if (pressed.includes(higher) && hand.place < 2) {
      typed = withDigit(typed, hand.place, hand.before);
      const place = hand.place + 2;
      next[side] = { ...hand, place, before: digitAt(typed, place) };
      typed = withDigit(typed, place, digitOf(hand));
    }
  }
  for (const button of pressed) {
    const found = beads[button];
    if (found === undefined) continue;
    const { side, bead } = found;
    const place = placeOf[side] + (held.has(higher) ? 2 : 0);
    const hand = next[side] ?? { unit: 0, hasFive: false, place, before: digitAt(typed, place) };
    const made = bead === 5 ? { ...hand, hasFive: true } : { ...hand, unit: bead };
    next[side] = made;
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
