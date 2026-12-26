// localStorage and not IndexedDB: it is read before the first paint, so the game never
// flashes in the wrong language. The prefix is there because GitHub Pages shares the origin.
const LOCALE_KEY = 'carry-one.locale';

/** Null when nothing was saved or the browser blocks the storage. */
export function readLocale(): string | null {
  try {
    return localStorage.getItem(LOCALE_KEY);
  } catch {
    return null;
  }
}

export function saveLocale(locale: string): void {
  try {
    localStorage.setItem(LOCALE_KEY, locale);
  } catch {
    // Blocked or full: the choice lasts until the page closes.
  }
}
