import en from '../../../locales/en.json';
import type { Catalog, Catalogs } from './translator';

const files = import.meta.glob<Catalog>('../../../locales/*.json', { eager: true, import: 'default' });

/** Every file in locales/, by language tag. English is named apart because it is the fallback. */
export const catalogs: Catalogs = {
  ...Object.fromEntries(
    Object.entries(files).map(([path, catalog]) => [path.replace(/^.*\/|\.json$/g, ''), catalog]),
  ),
  en,
};
