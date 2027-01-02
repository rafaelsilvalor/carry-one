import { maxTools, tools, type Tool } from '../core/engine/tools';

// localStorage and not IndexedDB: it is read before the first paint, so the game never
// flashes in the wrong language. The prefix is there because GitHub Pages shares the origin.
const LOCALE_KEY = 'carry-one.locale';
const SOUND_KEY = 'carry-one.sound';
const MUSIC_KEY = 'carry-one.music';
const CHOICE_KEY = 'carry-one.climb';
const SPRINT_KEY = 'carry-one.sprint';
const THEME_KEY = 'carry-one.theme';
const TILT_KEY = 'carry-one.tilt';
const TOOLS_KEY = 'carry-one.tools';
const MOTION_KEY = 'carry-one.motion';
const PAD_KEY = 'carry-one.pad';
const PAD_GUIDE_KEY = 'carry-one.pad-guide';
const PAD_SIZE_KEY = 'carry-one.pad-size';
/** index.html reads it by this name, before any module of the game. */
const PAGE_KEY = 'carry-one.page';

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

/** On, and lower than the sounds of the answers, until someone changes it. The volume goes from 5 to 100. */
export function readMusic(): { isOn: boolean; volume: number } {
  const [, state, volume] = /^(on|off) (\d{1,3})$/.exec(read(MUSIC_KEY) ?? '') ?? [];
  return { isOn: state !== 'off', volume: volume === undefined ? 60 : Math.min(100, Math.max(5, Number(volume))) };
}

export function saveMusic({ isOn, volume }: { isOn: boolean; volume: number }): void {
  save(MUSIC_KEY, `${isOn ? 'on' : 'off'} ${volume}`);
}

/** The last climb or Sprint chosen, or the Training. It may no longer exist in the game. */
export function readChoiceId(): string | null {
  return read(CHOICE_KEY);
}

export function saveChoiceId(id: string): void {
  save(CHOICE_KEY, id);
}

/** The last difficulty chosen for the Sprint, which stays while another run is chosen. It may no longer exist. */
export function readSprintId(): string | null {
  return read(SPRINT_KEY);
}

export function saveSprintId(id: string): void {
  save(SPRINT_KEY, id);
}

/** The last theme chosen. It may no longer exist in the game. */
export function readThemeId(): string | null {
  return read(THEME_KEY);
}

export function saveThemeId(id: string): void {
  save(THEME_KEY, id);
}

/** The last tilt chosen. The theme in use may not have it. */
export function readTilt(): string | null {
  return read(TILT_KEY);
}

export function saveTilt(tilt: string): void {
  save(TILT_KEY, tilt);
}

/** As `src/ui/water/motion.ts` writes it. */
export function readMotion(): string | null {
  return read(MOTION_KEY);
}

export function saveMotion(motion: string): void {
  save(MOTION_KEY, motion);
}

/** As `src/ui/navigation/padWay.ts` names it. */
export function readPadWay(): string | null {
  return read(PAD_KEY);
}

export function savePadWay(way: string): void {
  save(PAD_KEY, way);
}

export function readPadGuide(): string | null {
  return read(PAD_GUIDE_KEY);
}

export function savePadGuide(guide: string): void {
  save(PAD_GUIDE_KEY, guide);
}

export function readPadSize(): string | null {
  return read(PAD_SIZE_KEY);
}

export function savePadSize(size: string): void {
  save(PAD_SIZE_KEY, size);
}

/** The tools for the Training, in the order they were chosen. Places until someone chooses, or chooses none. */
export function readTools(): Tool[] {
  const saved = read(TOOLS_KEY)?.split(' ') ?? ['places'];
  return [...new Set(saved)].flatMap((name) => tools.filter((tool) => tool === name)).slice(0, maxTools);
}

export function saveTools(chosen: readonly Tool[]): void {
  save(TOOLS_KEY, chosen.join(' '));
}

/** How the empty page looks while the game loads on the next visit, so another theme never shows first. */
export function savePageLook(colorScheme: 'dark' | 'light', background: string): void {
  save(PAGE_KEY, `${colorScheme} ${background}`);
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
