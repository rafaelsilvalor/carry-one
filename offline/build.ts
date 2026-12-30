import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

const workerName = 'sw.js';

/** Writes the worker of the game that is in `folder`, already built. */
export function writeWorker(folder: string): void {
  const names = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(resolve(folder).length + 1).split(sep).join('/'))
    .filter((name) => name !== workerName)
    .sort();
  const files = names
    .filter((name) => !name.endsWith('.mp3'))
    .map((name) => ({ name, integrity: `sha256-${sha256(readFileSync(join(folder, name))).digest('base64')}` }));
  const music = names.filter((name) => name.endsWith('.mp3'));
  const source = readFileSync(join(import.meta.dirname, 'worker.js'), 'utf8');
  // The same content is the same version, so publishing it again changes nothing.
  const version = sha256(source + JSON.stringify([files, music])).digest('hex').slice(0, 12);
  const worker = source
    .replace('__VERSION__', () => version)
    .replace('__FILES__', () => JSON.stringify(files, null, 2))
    .replace('__MUSIC__', () => JSON.stringify(music, null, 2));
  writeFileSync(join(folder, workerName), worker);
}

const sha256 = (content: string | Buffer) => createHash('sha256').update(content);

/** The last step of `npm run build`. */
export function offline(): Plugin {
  let folder = '';
  return {
    name: 'carry-one:offline',
    apply: 'build',
    configResolved: ({ root, build }) => {
      folder = resolve(root, build.outDir);
    },
    // After every file is written, the ones of public/ too.
    closeBundle: { order: 'post', handler: () => writeWorker(folder) },
  };
}
