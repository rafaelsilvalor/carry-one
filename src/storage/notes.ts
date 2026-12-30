import { isLaterPart, keyOf, recordRunFormat, trainingFormat, type Entry } from './trainingFormat';

// localStorage and not IndexedDB: it writes at once, so a page that closes in that instant loses nothing.
// One key for each run, or two tabs would erase what the other one wrote.
const prefix = 'carry-one.unsaved.';

/** Never throws: without it, the run is only lost if the page closes before it is saved. */
export function note(entry: Entry): void {
  try {
    localStorage.setItem(prefix + keyOf(entry), JSON.stringify(entry));
  } catch {
    // Blocked or full.
  }
}

/** Call it with what was saved. A later part of the same run, from this page or another tab, stays noted. */
export function eraseNote(entry: Entry): void {
  try {
    if (read(localStorage.getItem(prefix + keyOf(entry))).some((noted) => isLaterPart(noted, entry))) return;
    localStorage.removeItem(prefix + keyOf(entry));
  } catch {
    // Blocked.
  }
}

/** What an earlier page did not have the time or the space to save, the oldest first. */
export function readNotes(): Entry[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .flatMap((key) => read(localStorage.getItem(key)))
      .toSorted((a, b) => endOf(a) - endOf(b));
  } catch {
    return [];
  }
}

/** An offer comes after the run that brought it, and has no time of its own. */
const endOf = (entry: Entry) => ('endedAt' in entry ? entry.endedAt : Infinity);

/** Nothing when it is damaged. */
function read(text: string | null): Entry[] {
  try {
    const data: unknown = JSON.parse(text ?? '');
    const entry = trainingFormat.safeParse(data).data ?? recordRunFormat.safeParse(data).data;
    return entry === undefined ? [] : [entry];
  } catch {
    return [];
  }
}
