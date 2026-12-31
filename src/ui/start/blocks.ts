/**
 * The drawings of the menu, one letter for each block: `#` is full, `o` is an outline and `*` has the color that asks
 * for attention, as in the staircase of the Climb. To change a drawing, change its letters.
 */
export const blocks = {
  play: ['##.....', '####...', '#####*.', '######*', '#####*.', '####...', '##.....'],
  arcade: ['...*...', '..***..', '...*...', '...#...', '...#...', '.#####.', 'ooooooo'],
  check: ['......*', '.....**', '#...**.', '##.**..', '.###...', '..#....'],
  cup: ['.#####.', 'o#####o', 'o#####o', '.#####.', '..###..', '...#...', '.*****.'],
  gear: ['..#.#..', '.#####.', '##...##', '.#.*.#.', '##...##', '.#####.', '..#.#..'],
  sliders: ['##*oooo', '.......', '#####*o', '.......', '###*ooo'],
  window: ['ooooooo', 'o.....o', '######*', '####...', 'o.....o', 'ooooooo'],
  speaker: ['...#...', '..##..*', '####.*.', '####.*.', '####.*.', '..##..*', '...#...'],
  speech: ['#######', '#.....#', '#.*.*.#', '#.....#', '#######', '.##....', '.#.....'],
  box: ['.*****.', '.......', '.#####.', '.......', 'ooooooo', 'o.ooo.o', 'ooooooo'],
  up: ['...*...', '..***..', '.*.*.*.', '...*...', 'o.....o', 'o.....o', 'ooooooo'],
  down: ['...*...', '...*...', '.*.*.*.', '..***..', 'o..*..o', 'o.....o', 'ooooooo'],
  star: ['...#...', '...#...', '#######', '.##*##.', '..###..', '.##.##.', '.#...#.'],
} as const satisfies Record<string, readonly string[]>;

export type Blocks = keyof typeof blocks;

const states = { '#': 'done', '*': 'here', o: 'open' } as const;

export interface Block {
  column: number;
  row: number;
  state: (typeof states)[keyof typeof states];
}

export function blocksOf(name: Blocks): Block[] {
  return blocks[name].flatMap((line, y) =>
    [...line].flatMap((letter, x) => (letter === '#' || letter === '*' || letter === 'o' ? [{ column: x + 1, row: y + 1, state: states[letter] }] : [])),
  );
}
