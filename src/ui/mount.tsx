import { StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './base.css';
import './fonts/fonts.css';
import { catalogs } from './i18n/catalogs';
import { I18nProvider } from './i18n/I18nProvider';
import { PSEUDO_LOCALE, withPseudoLocale } from './i18n/pseudoLocale';
import { SoundProvider } from './sound/SoundProvider';
import { applyTheme } from './theme/applyTheme';
import { chooseTheme, loadThemes } from './theme/loadThemes';
import { themeFiles } from './theme/themeFiles';

/** Draws `children` in the page, with the theme, the language and the sounds of the game. */
export function mount(children: ReactNode): void {
  const root = document.getElementById('root');
  if (!root) throw new Error('Missing #root element');

  // `npm run dev` with ?pseudo in the address shows every text 40% longer.
  const pseudo = import.meta.env.DEV && new URLSearchParams(location.search).has('pseudo');
  const language = pseudo ? { catalogs: withPseudoLocale(catalogs), initialLocale: PSEUDO_LOCALE } : {};

  const { themes, errors } = loadThemes(themeFiles);
  if (errors.length > 0) console.error('Refused themes:', errors);
  const theme = chooseTheme(themes);
  if (theme) applyTheme(theme, document.documentElement);

  createRoot(root).render(
    <StrictMode>
      <I18nProvider {...language}>
        <SoundProvider sounds={theme?.sounds}>
          {children}
        </SoundProvider>
      </I18nProvider>
    </StrictMode>,
  );
}
