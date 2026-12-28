import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from './fixtures';

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

// Remove this when a screen of the game opens the placement test and the Training.
test('keeps the placement test and the help after a mistake out of the published game', () => {
  const files = readdirSync(new URL('dist/', root), { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile())
    .map(({ parentPath, name }) => `${parentPath}/${name}`);
  expect(files.filter((file) => file.endsWith('.html')).map((file) => file.split('/').at(-1))).toEqual(['index.html']);

  const published = files.filter((file) => /\.(html|js|css)$/.test(file)).map((file) => readFileSync(file, 'utf8')).join('\n');
  // A class of a screen that is there, to know that classes survive the build.
  expect(published).toContain('result-score');
  for (const [mark, source] of [
    ['placement-intro', 'src/ui/training/PlacementIntro.tsx'],
    ['placement-end', 'src/ui/training/PlacementEnd.tsx'],
    ['placement-times', 'src/ui/training/placement.css'],
    ['mistake-hint', 'src/ui/training/MistakeHelp.tsx'],
    ['mistake-cells', 'src/ui/training/mistakeHelp.css'],
    ['No way to explain', 'src/core/engine/shortcut.ts'],
  ] as const) {
    expect(read(source), `${mark} is still a mark of ${source}`).toContain(mark);
    expect(published, `${source} is in the build`).not.toContain(mark);
  }
});
