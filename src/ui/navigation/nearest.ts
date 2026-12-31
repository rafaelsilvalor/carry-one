export const directions = ['up', 'down', 'left', 'right'] as const;
export type Direction = (typeof directions)[number];

/** The sides of something on the screen, as `getBoundingClientRect` gives them. */
export interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** What is out of line counts this many times more than what is far. */
const asideWeight = 2;

/** The index of the box that a person would expect to go to. Undefined with nothing on that side. */
export function nearest(from: Box, boxes: readonly Box[], direction: Direction): number | undefined {
  const start = turned(from, direction);
  let best: { index: number; cost: number } | undefined;
  boxes.forEach((box, index) => {
    const end = turned(box, direction);
    if (end.near < (start.near + start.far) / 2) return;
    const aside = Math.max(0, end.low - start.high, start.low - end.high);
    const ahead = Math.max(0, end.near - start.far);
    // To the sides, only what is about in the same line or more beside than above: in a list, left must not mean up.
    if ((direction === 'left' || direction === 'right') && aside > Math.max(ahead, start.high - start.low)) return;
    const middles = Math.abs(end.low + end.high - start.low - start.high) / 2;
    // The middles only decide between boxes that are as near.
    const cost = ahead + asideWeight * aside + middles / 1000;
    if (best === undefined || cost < best.cost) best = { index, cost };
  });
  return best?.index;
}

/** The box as if the direction was always the one that grows: `near` and `far` along it, `low` and `high` across. */
function turned({ left, right, top, bottom }: Box, direction: Direction) {
  switch (direction) {
    case 'down':
      return { near: top, far: bottom, low: left, high: right };
    case 'up':
      return { near: -bottom, far: -top, low: left, high: right };
    case 'right':
      return { near: left, far: right, low: top, high: bottom };
    case 'left':
      return { near: -right, far: -left, low: top, high: bottom };
  }
}
