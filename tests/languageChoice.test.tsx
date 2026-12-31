import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readLocale, saveLocale } from '../src/storage/settings';
import { App } from '../src/ui/App';
import { I18nProvider } from '../src/ui/i18n/I18nProvider';
import { MusicProvider } from '../src/ui/music/MusicProvider';
import { SoundProvider } from '../src/ui/sound/SoundProvider';
import { ThemeProvider } from '../src/ui/theme/ThemeProvider';

function stubBrowser(languages: string[], saved?: string) {
  const items = new Map(saved ? [['carry-one.locale', saved]] : []);
  vi.stubGlobal('navigator', { languages });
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

const screen = () =>
  renderToStaticMarkup(
    <I18nProvider>
      <ThemeProvider themes={[]}>
        <SoundProvider sounds={undefined}><MusicProvider>
          <App />
        </MusicProvider></SoundProvider>
      </ThemeProvider>
    </I18nProvider>,
  );

afterEach(() => vi.unstubAllGlobals());

describe('the language on opening the game', () => {
  it('follows the browser on first use', () => {
    stubBrowser(['pt-PT', 'en']);
    expect(screen()).toContain('Evolução');
  });

  it('prefers the saved choice', () => {
    stubBrowser(['pt-BR'], 'en');
    expect(screen()).toContain('Progress');
  });

  it('goes back to the browser when the saved language no longer exists', () => {
    stubBrowser(['pt-BR'], 'xx');
    expect(screen()).toContain('Evolução');
  });

  it('works with the storage blocked', () => {
    stubBrowser(['pt-BR']);
    blockStorage();
    expect(screen()).toContain('Evolução');
  });
});

describe('the saved language', () => {
  it('is read back', () => {
    stubBrowser([]);
    expect(readLocale()).toBeNull();
    saveLocale('pt-BR');
    expect(readLocale()).toBe('pt-BR');
  });

  it('is ignored when the storage is blocked', () => {
    blockStorage();
    expect(() => saveLocale('en')).not.toThrow();
    expect(readLocale()).toBeNull();
  });
});
