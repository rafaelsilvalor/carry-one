// localStorage and not IndexedDB: it is read before the first paint, so the game never
// flashes in the wrong language. The prefix is there because GitHub Pages shares the origin.
const LOCALE_KEY = 'carry-one.locale';
const SOUND_KEY = 'carry-one.sound';

/** Null when nothing was saved or the browser blocks the storage. */
export function readLocale(): string | null {
  return read(LOCALE_KEY);
}

export function saveLocale(locale: string): void {
  save(LOCALE_KEY, locale);
}

/** On, until someone turns it off. */
export function readSoundOn(): boolean {
  return read(SOUND_KEY) !== 'off';
}

export function saveSoundOn(isOn: boolean): void {
  save(SOUND_KEY, isOn ? 'on' : 'off');
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Blocked or full: the choice lasts until the page closes.
  }
}
