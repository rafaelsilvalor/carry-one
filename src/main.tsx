import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/base.css';
import './ui/fonts/fonts.css';
import { catalogs } from './ui/i18n/catalogs';
import { I18nProvider } from './ui/i18n/I18nProvider';
import { PSEUDO_LOCALE, withPseudoLocale } from './ui/i18n/pseudoLocale';
import { SoundProvider } from './ui/sound/SoundProvider';
import { applyTheme } from './ui/theme/applyTheme';
import { chooseTheme, loadThemes } from './ui/theme/loadThemes';
import { themeFiles } from './ui/theme/themeFiles';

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
        <App />
      </SoundProvider>
    </I18nProvider>
  </StrictMode>,
);
