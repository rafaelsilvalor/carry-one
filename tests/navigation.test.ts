import { describe, expect, it } from 'vitest';
import { createRandom } from '../src/core/engine/random';
import { directions, nearest, type Box } from '../src/ui/navigation/nearest';
import { readPads, repeatAfterMs, repeatEveryMs, type PadReading, type PadState } from '../src/ui/navigation/pad';

const box = (left: number, top: number, width = 100, height = 40): Box => ({ left, top, right: left + width, bottom: top + height });
const opposite = { up: 'down', down: 'up', left: 'right', right: 'left' } as const;

describe('nearest', () => {
  it('goes to the next one of a list, and not over it', () => {
    const [first, second, third] = [box(0, 0), box(0, 50), box(0, 100)];
    expect(nearest(second, [first, third], 'down')).toBe(1);
    expect(nearest(first, [second, third], 'down')).toBe(0);
    expect(nearest(third, [first, second], 'up')).toBe(1);
  });

  it('prefers what is in line over what is a little nearer', () => {
    expect(nearest(box(0, 0), [box(300, 50), box(0, 90)], 'down')).toBe(1);
  });

  it('does not take a row above for one to the left', () => {
    expect(nearest(box(200, 200), [box(0, 0)], 'left')).toBeUndefined();
    expect(nearest(box(200, 200), [box(0, 0)], 'up')).toBe(0);
  });

  it('goes to a column beside that starts lower', () => {
    expect(nearest(box(0, 0), [box(400, 120)], 'right')).toBe(0);
  });

  it('says nothing when that side is empty', () => {
    for (const direction of directions) expect(nearest(box(0, 0), [], direction)).toBeUndefined();
    expect(nearest(box(0, 0), [box(0, 50)], 'up')).toBeUndefined();
  });

  it('never goes against the direction, so the same key held always ends', () => {
    const random = createRandom('navigation');
    const anyBox = () => box(random.int(0, 1000), random.int(0, 1000), random.int(1, 300), random.int(1, 300));
    const middle = ({ left, right, top, bottom }: Box) => ({ up: -top - bottom, down: top + bottom, left: -left - right, right: left + right });
    let moves = 0;
    for (let i = 0; i < 500; i++) {
      const from = anyBox();
      const boxes = Array.from({ length: random.int(1, 12) }, anyBox);
      for (const direction of directions) {
        const found = boxes[nearest(from, boxes, direction) ?? -1];
        if (found === undefined) continue;
        moves += 1;
        expect(middle(found)[direction]).toBeGreaterThan(middle(from)[direction]);
      }
    }
    expect(moves).toBeGreaterThan(500);
  });

  it('comes back in a grid', () => {
    const grid = [0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => box(column * 120, row * 60)));
    const beside = (from: Box, direction: (typeof directions)[number]) => {
      const others = grid.filter((other) => other !== from);
      return others[nearest(from, others, direction) ?? -1];
    };
    for (const from of grid) {
      for (const direction of directions) {
        const next = beside(from, direction);
        if (next !== undefined) expect(beside(next, opposite[direction])).toBe(from);
      }
    }
  });
});

describe('the pad', () => {
  const pad = (down: readonly number[] = [], axes = [0, 0]): PadReading => ({ mapping: 'standard', buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })), axes });
  /** What each reading gave, one every 16 ms. */
  const play = (readings: readonly PadReading[], first: PadState | null = { held: [], repeatAt: 0 }) => {
    let state = first;
    return readings.map((reading, i) => {
      const read = readPads(state, [reading], i * 16);
      state = read.state;
      return read.presses;
    });
  };

  it('tells a button once, however long it is held', () => {
    expect(play([pad([0]), ...Array.from({ length: 100 }, () => pad([0]))]).flat()).toEqual(['choose']);
    expect(play([pad([1]), pad(), pad([1])]).flat()).toEqual(['back', 'back']);
  });

  it('tells the cross and the stick the same way', () => {
    expect(play([pad([12]), pad(), pad([13]), pad(), pad([14]), pad(), pad([15])]).flat()).toEqual(['up', 'down', 'left', 'right']);
    expect(play([pad([], [0, -1]), pad(), pad([], [0.2, 0.9]), pad(), pad([], [-0.8, 0.3]), pad(), pad([], [1, 0])]).flat()).toEqual(['up', 'down', 'left', 'right']);
  });

  it('ignores a stick almost at rest', () => {
    expect(play([pad([], [0.3, -0.45])]).flat()).toEqual([]);
  });

  it('repeats a direction that is held, after a while', () => {
    const count = Math.ceil((repeatAfterMs + 3 * repeatEveryMs) / 16) + 3;
    const told = play(Array.from({ length: count }, () => pad([13])));
    expect(told[0]).toEqual(['down']);
    expect(told.slice(1, Math.floor(repeatAfterMs / 16)).flat()).toEqual([]);
    expect(told.flat().length).toBeGreaterThanOrEqual(4);
    expect(told.flat().length).toBeLessThanOrEqual(5);
  });

  it('does not count what was already down when the reading started', () => {
    expect(play([pad([0, 13]), pad([0, 13])], null).flat()).toEqual([]);
  });

  it('reads a pad with fewer buttons', () => {
    expect(play([{ mapping: 'standard', buttons: [{ pressed: true }], axes: [] }]).flat()).toEqual(['choose']);
  });

  it('goes one way in the diagonal, also with a hand that shakes', () => {
    const shaking = Array.from({ length: 20 }, (_, i) => pad([], i % 2 === 0 ? [0.72, 0.7] : [0.7, 0.72]));
    expect(play(shaking).flat()).toEqual(['right']);
    const atTheEdge = Array.from({ length: 20 }, (_, i) => pad([], [0, i % 2 === 0 ? 0.52 : 0.48]));
    expect(play(atTheEdge).flat()).toEqual(['down']);
    expect(play([pad([], [0.9, 0]), pad([], [0.1, 0.9])]).flat()).toEqual(['right', 'down']);
  });

  it('never walks by itself with a broken stick or an unknown device', () => {
    const broken = Array.from({ length: 200 }, () => pad([], [-1, 0]));
    expect(play(broken, null).flat()).toEqual([]);
    expect(play(broken.map((reading) => ({ ...reading, mapping: '' }))).flat()).toEqual([]);
  });
});
