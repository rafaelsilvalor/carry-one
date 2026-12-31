import type { Direction } from './nearest';

export type PadPress = Direction | 'choose' | 'back';

/** The part of a `Gamepad` that is read. */
export interface PadReading {
  /** Any other layout has its buttons and sticks in unknown places. */
  mapping: string;
  buttons: readonly { readonly pressed: boolean; readonly value?: number }[];
  axes: readonly number[];
}

export interface PadState {
  held: readonly PadPress[];
  /** When the direction that is held counts again. */
  repeatAt: number;
}

/** Places in the standard layout of the browsers: A and B of an Xbox pad, and the cross. */
const buttonOf = { choose: 0, back: 1, up: 12, down: 13, left: 14, right: 15 } as const;

/** A stick at rest is never exactly at zero. */
const tilted = 0.5;
/** Once told, a direction goes on until the stick is well back, or clearly on another side: a hand shakes. */
const stillTilted = 0.35;
const clearlyMore = 1.5;
export const repeatAfterMs = 400;
export const repeatEveryMs = 120;

/**
 * What was pressed since `before`, with every pad as one. Without `before` nothing counts: a button that was
 * already down was meant for something else.
 */
export function readPads(before: PadState | null, all: readonly PadReading[], now: number): { state: PadState; presses: readonly PadPress[]; isRepeat: boolean } {
  const pads = all.filter(({ mapping }) => mapping === 'standard');
  const last = before?.held.find((press): press is Direction => press !== 'choose' && press !== 'back');
  const isDown = (press: PadPress) => pads.some(({ buttons }) => buttons[buttonOf[press]]?.pressed);
  const direction = (['up', 'down', 'left', 'right'] as const).find(isDown) ?? pads.map((pad) => leaning(pad, last)).find((found) => found !== undefined);
  const held: PadPress[] = (['choose', 'back'] as const).filter(isDown);
  if (direction !== undefined) held.push(direction);

  // Never repeats what it did not tell: a broken stick would walk by itself.
  if (before === null) return { state: { held, repeatAt: Infinity }, presses: [], isRepeat: false };
  const presses = held.filter((press) => !before.held.includes(press));
  if (direction !== undefined && !presses.includes(direction) && now >= before.repeatAt) {
    return { state: { held, repeatAt: now + repeatEveryMs }, presses: [...presses, direction], isRepeat: true };
  }
  const isNew = direction !== undefined && presses.includes(direction);
  return { state: { held, repeatAt: isNew ? now + repeatAfterMs : before.repeatAt }, presses, isRepeat: false };
}

function leaning({ axes: [x = 0, y = 0] }: PadReading, last: Direction | undefined): Direction | undefined {
  if (last !== undefined) {
    const along = { up: -y, down: y, left: -x, right: x }[last];
    const across = Math.abs(last === 'up' || last === 'down' ? x : y);
    if (along >= stillTilted && across < along * clearlyMore) return last;
  }
  if (Math.max(Math.abs(x), Math.abs(y)) < tilted) return undefined;
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

/** Every button by its place, with the names of an Xbox pad. */
const buttons = {
  0: 'a',
  1: 'b',
  2: 'x',
  3: 'y',
  4: 'lb',
  5: 'rb',
  6: 'lt',
  7: 'rt',
  8: 'view',
  9: 'menu',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
} as const;
export type PadButton = (typeof buttons)[keyof typeof buttons];

/** A trigger counts from here, and until it is well back: a finger rests on it. */
const pulled = 0.4;
const stillPulled = 0.2;

/** What is down, with every pad as one. */
export function heldButtons(before: ReadonlySet<PadButton>, all: readonly PadReading[]): ReadonlySet<PadButton> {
  const held = new Set<PadButton>();
  for (const pad of all) {
    if (pad.mapping !== 'standard') continue;
    for (const [place, name] of Object.entries(buttons)) {
      const button = pad.buttons[Number(place)];
      if (button === undefined) continue;
      const isTrigger = name === 'lt' || name === 'rt';
      if (isTrigger && button.value !== undefined ? button.value > (before.has(name) ? stillPulled : pulled) : button.pressed) held.add(name);
    }
  }
  return held;
}
