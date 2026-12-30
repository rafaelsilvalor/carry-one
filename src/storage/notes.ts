import { keyOf, recordRunFormat, trainingFormat, type Entry } from './trainingFormat';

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

export function eraseNote(entry: Entry): void {
  try {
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
