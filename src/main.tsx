import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import { catalogs } from './ui/i18n/catalogs';
import { I18nProvider } from './ui/i18n/I18nProvider';
import { PSEUDO_LOCALE, withPseudoLocale } from './ui/i18n/pseudoLocale';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

// `npm run dev` with ?pseudo in the address shows every text 40% longer.
const pseudo = import.meta.env.DEV && new URLSearchParams(location.search).has('pseudo');
const language = pseudo ? { catalogs: withPseudoLocale(catalogs), initialLocale: PSEUDO_LOCALE } : {};

createRoot(root).render(
  <StrictMode>
    <I18nProvider {...language}>
      <App />
    </I18nProvider>
  </StrictMode>,
);
