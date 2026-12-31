import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './base.css';
import './fonts/fonts.css';
import { catalogs } from './i18n/catalogs';
import { I18nProvider } from './i18n/I18nProvider';
import { PSEUDO_LOCALE, withPseudoLocale } from './i18n/pseudoLocale';
import { MusicProvider } from './music/MusicProvider';
import { Navigation } from './navigation/Navigation';
import { SoundProvider } from './sound/SoundProvider';
import { loadThemes } from './theme/loadThemes';
import { themeFiles } from './theme/themeFiles';
import { ThemeProvider } from './theme/ThemeProvider';
import { useTheme } from './theme/useTheme';

/** Draws `children` in the page, with the theme, the language and the sounds of the game. */
export function mount(children: ReactNode, files = themeFiles): void {
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root element');

  // `npm run dev` with ?pseudo in the address shows every text 40% longer.
  const pseudo = import.meta.env.DEV && new URLSearchParams(location.search).has('pseudo');
  const language = pseudo ? { catalogs: withPseudoLocale(catalogs), initialLocale: PSEUDO_LOCALE } : {};

  const { themes, errors } = loadThemes(files);
  if (errors.length > 0) console.error('Refused themes:', errors);

  createRoot(root).render(
    <StrictMode>
      <I18nProvider {...language}>
        <ThemeProvider themes={themes}>
          {/* First, because on a phone its line is over the screen. */}
          <Navigation />
          <ThemedSounds>
            <MusicProvider>{children}</MusicProvider>
          </ThemedSounds>
        </ThemeProvider>
      </I18nProvider>
    </StrictMode>,
  );
}

function ThemedSounds({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  return <SoundProvider sounds={theme?.sounds}>{children}</SoundProvider>;
}
