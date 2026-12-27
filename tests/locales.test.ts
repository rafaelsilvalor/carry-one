import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describePrompt } from '../src/core/engine/question';
import { catalogs } from '../src/ui/i18n/catalogs';
import { listLanguages } from '../src/ui/i18n/translator';

const folder = new URL('../locales/', import.meta.url);
const files = readdirSync(folder).filter((file) => file.endsWith('.json'));
const read = (file: string) => JSON.parse(readFileSync(new URL(file, folder), 'utf8')) as Record<string, unknown>;
const english = read('en.json');
const placeholders = (text: unknown) => (String(text).match(/\{\w+\}/g) ?? []).sort();

describe.each(files)('locales/%s', (file) => {
  const catalog = read(file);

  it('has the same keys as English, none missing and none extra', () => {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(english).sort());
  });

  it('has a text in every key, with the same values as English', () => {
    for (const [key, text] of Object.entries(catalog)) {
      expect(text, key).toEqual(expect.stringMatching(/\S/));
      expect(placeholders(text), key).toEqual(placeholders(english[key]));
    }
  });

  it('is named with a valid language tag', () => {
    const tag = file.replace('.json', '');
    expect(Intl.getCanonicalLocales(tag)).toEqual([tag]);
  });
});

it('offers every file in locales/ in the language list', () => {
  expect(
    listLanguages(catalogs)
      .map(({ locale }) => `${locale}.json`)
      .sort(),
  ).toEqual([...files].sort());
});

it('has a text for each prompt of the core', () => {
  for (const operator of ['add', 'subtract', 'multiply', 'divide'] as const) {
    expect(english).toHaveProperty([describePrompt({ kind: 'operation', operator, left: 1, right: 1 }).key]);
  }
});

it('warns of the storage in words that also hold after a placement test, which is not a run', () => {
  for (const file of files) expect(read(file)['storage.mayLose'], file).not.toMatch(/\b(your|suas) runs\b/i);
});
