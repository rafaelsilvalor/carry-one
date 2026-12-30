import { eraseNote, note, readNotes } from '../../storage/notes';
import { hasCompleteRuns } from '../../storage/runs';
import { saveEntry } from '../../storage/saveEntry';
import { isLaterPart, keyOf, type Entry } from '../../storage/trainingFormat';

/**
 * What failed to save, of any kind of run, the oldest first. Each later save tries it again, and so does
 * the next page, if this one closes.
 */
const unsaved = new Map<string, Entry>(readNotes().map((entry) => [keyOf(entry), entry]));

/** The same run can fail more than once, each time further on. The latest part stays. */
export function hold(entry: Entry): void {
  const whole = longest(entry);
  unsaved.set(keyOf(entry), whole);
  note(whole);
}

/** Call it with what was really saved: a later part of the same run stays held. */
export function release(saved: Entry): void {
  if (longest(saved) !== saved) return;
  unsaved.delete(keyOf(saved));
  eraseNote(saved);
}

/** The held one, when it is a later part of the run than this. */
export function longest(entry: Entry): Entry {
  const held = unsaved.get(keyOf(entry));
  return held !== undefined && isLaterPart(held, entry) ? held : entry;
}

export function heldEntries(): Entry[] {
  return [...unsaved.values()];
}

/** Never rejects: what fails again stays for the next time, and does not stop the run that just ended. */
export async function saveEarlier(except?: Entry): Promise<void> {
  const entries = heldEntries().filter((entry) => except === undefined || keyOf(entry) !== keyOf(except));
  if (entries.length === 0) return;
  const hadRuns = await hasComplete();
  for (const entry of entries) {
    try {
      await saveEntry(entry);
      release(entry);
    } catch {
      // It stays held.
    }
  }
  if (!hadRuns && (await hasComplete())) owesRequest = true;
}

/** The first run on this device was saved late, when it was not the time to ask the browser to keep the data. */
let owesRequest = false;

/** Whether the browser is still to be asked. True only once. */
export function takeRequest(): boolean {
  const owed = owesRequest;
  owesRequest = false;
  return owed;
}

/** What cannot be read counts as an old device: there is nothing to ask for. */
const hasComplete = () => hasCompleteRuns().catch(() => true);
