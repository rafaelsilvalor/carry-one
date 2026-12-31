import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import mix from '../themes/mix.json';
import { readThemeId, saveThemeId } from '../src/storage/settings';
import { I18nProvider } from '../src/ui/i18n/I18nProvider';
import { loadThemes } from '../src/ui/theme/loadThemes';
import { MusicProvider } from '../src/ui/music/MusicProvider';
import { SoundProvider } from '../src/ui/sound/SoundProvider';
import { useSettings } from '../src/ui/start/useSettings';
import { ThemeProvider } from '../src/ui/theme/ThemeProvider';
import { paper } from './themes';

function stubBrowser(language: string, saved?: string) {
  const items = new Map(saved ? [['carry-one.theme', saved]] : []);
  vi.stubGlobal('navigator', { languages: [language] });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
  });
}

function blockStorage() {
  const refuse = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse });
}

/** What the setting offers, with the value in use first. Nothing when the menu leaves it out. */
const picker = (...files: { id: string }[]) =>
  renderToStaticMarkup(
    <I18nProvider>
      <ThemeProvider themes={loadThemes(Object.fromEntries(files.map((file) => [`${file.id}.json`, file]))).themes}>
        <SoundProvider sounds={undefined}>
          <MusicProvider>
            <Offer />
          </MusicProvider>
        </SoundProvider>
      </ThemeProvider>
    </I18nProvider>,
  );

function Offer() {
  const { theme } = useSettings();
  if (theme?.kind !== 'options') return null;
  return [theme.value, ...theme.options.map(({ name }) => name)].join(', ');
}

afterEach(() => vi.unstubAllGlobals());

describe('the choice of the theme', () => {
  it.each([
    ['en', 'Mix', 'Paper'],
    ['pt-BR', 'Mistura', 'Papel'],
  ])('lists every theme with its name in %s', (language, ...texts) => {
    stubBrowser(language);
    for (const text of texts) expect(picker(mix, paper)).toContain(text);
  });

  it('is not there with a single theme', () => {
    stubBrowser('en');
    expect(picker(mix)).toBe('');
  });

  it.each([
    ['Mix on the first visit', undefined, 'mix'],
    ['the saved one', 'paper', 'paper'],
    ['Mix when the saved one no longer exists', 'gone', 'mix'],
  ])('shows %s', (_case, saved, expected) => {
    stubBrowser('en', saved);
    expect(picker(mix, paper)).toMatch(new RegExp(`^${expected}, `));
  });

  it('works with the storage blocked', () => {
    stubBrowser('en');
    blockStorage();
    expect(picker(mix, paper)).toMatch(/^mix, /);
  });
});

describe('the saved theme', () => {
  it('is read back', () => {
    stubBrowser('en');
    expect(readThemeId()).toBeNull();
    saveThemeId('paper');
    expect(readThemeId()).toBe('paper');
  });
});
