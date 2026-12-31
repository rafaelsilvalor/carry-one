import { describe, expect, it } from 'vitest';
import { heldButtons, type PadButton } from '../src/ui/navigation/pad';
import { strike, type Hands } from '../src/ui/run/soroban';

/** Plays what the fingers do: `+` presses, `-` lets go, and buttons in the same word go together. */
function play(moves: string, typed = '', msEach = 100): string {
  let hands: Hands = {};
  const held = new Set<PadButton>();
  let at = 0;
  for (const move of moves.split(' ')) {
    at += msEach;
    const pressed: PadButton[] = [];
    for (const [, sign, name] of move.matchAll(/([+-])(\w+)/g)) {
      const button = name as PadButton;
      if (sign === '-') held.delete(button);
      else {
        held.add(button);
        pressed.push(button);
      }
    }
    ({ hands, typed } = strike(hands, typed, { pressed, held: new Set(held), at }));
  }
  return typed;
}

const left = ['', 'left', 'up', 'right', 'down'];
const right = ['', 'x', 'y', 'b', 'a'];
/** The buttons of a digit in a hand, as `+a+rb`. */
const chord = (digit: number, names: readonly string[], five: string, sign: '+' | '-') =>
  [digit % 5 > 0 ? names[digit % 5] : '', digit > 4 ? five : ''].filter(Boolean).map((name) => `${sign}${name}`).join('');

describe('the soroban on a pad', () => {
  it('writes every number of up to four digits, one hand at a time', () => {
    for (let n = 1; n < 10_000; n++) {
      const [units, tens, hundreds, thousands] = [0, 1, 2, 3].map((place) => Math.floor(n / 10 ** place) % 10) as [number, number, number, number];
      const make = (digit: number, names: readonly string[], five: string) => (digit === 0 ? [] : [chord(digit, names, five, '+'), chord(digit, names, five, '-')]);
      const moves = [
        ...(thousands > 0 ? [...make(thousands, right, 'rb'), '+lt', '-lt'] : []),
        ...(hundreds > 0 ? ['+lt', ...make(hundreds, left, 'lb'), '-lt'] : []),
        ...make(tens, left, 'lb'),
        ...make(units, right, 'rb'),
      ];
      expect(play(moves.join(' '))).toBe(String(n));
    }
  });

  it.each([
    ['both hands at once', '+lb+up+rb+b', '78'],
    ['the 5 a little later, and gone a little sooner', '+up +lb -lb -up', '70'],
    ['the hundreds and the units at once', '+lt+down+rb+y', '407'],
    ['the trigger a little later than the hand', '+down +lt -down-lt +left', '410'],
    ['another button of the same hand before the first one is up', '+up +right -up -right', '30'],
  ])('takes %s', (_, moves, typed) => {
    expect(play(moves)).toBe(typed);
  });

  it('replaces a digit and never adds to it, or the game would calculate', () => {
    // 47 + 38, thrown as beads: 40, 7, 30, 8.
    expect(play('+down -down +rb+y -rb-y +right -right +rb+b -rb-b')).toBe('38');
  });

  it('says "thousand" only with a quick press, after one digit', () => {
    expect(play('+lt -lt', '9')).toBe('9000');
    expect(play('+lt -lt', '9', 400)).toBe('9');
    expect(play('+lt -lt', '98')).toBe('98');
    expect(play('+lt -lt')).toBe('');
    expect(play('+lt +left -left -lt', '9')).toBe('109');
  });

  it('goes on from what the keyboard wrote', () => {
    expect(play('+x -x', '45')).toBe('41');
  });
});

describe('the buttons of a pad', () => {
  const pad = (at: number, value: number, mapping = 'standard') => ({
    mapping,
    axes: [],
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === at && value > 0, value: i === at ? value : 0 })),
  });

  it('come by name, from the known layout only', () => {
    expect([...heldButtons(new Set(), [pad(0, 1), pad(12, 1)])]).toEqual(['a', 'up']);
    expect(heldButtons(new Set(), [pad(0, 1, '')]).size).toBe(0);
  });

  it('take a trigger from half way, and until it is well back', () => {
    expect(heldButtons(new Set(), [pad(7, 0.3)]).size).toBe(0);
    expect(heldButtons(new Set(), [pad(7, 0.5)]).has('rt')).toBe(true);
    expect(heldButtons(new Set(['rt']), [pad(7, 0.3)]).has('rt')).toBe(true);
    expect(heldButtons(new Set(['rt']), [pad(7, 0.1)]).size).toBe(0);
  });
});
