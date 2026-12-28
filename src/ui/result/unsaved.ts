import { saveEntry } from '../../storage/saveEntry';
import { isLaterPart, keyOf, type Entry } from '../../storage/trainingFormat';

/**
 * What failed to save, of any kind of run, the oldest first. Each later save tries it again, until the
 * page closes.
 */
const unsaved = new Map<string, Entry>();

/** The same run can fail more than once, each time further on. The latest part stays. */
export function hold(entry: Entry): void {
  unsaved.set(keyOf(entry), longest(entry));
}

/** Call it with what was really saved: a later part of the same run stays held. */
export function release(saved: Entry): void {
  if (longest(saved) === saved) unsaved.delete(keyOf(saved));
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
  for (const entry of heldEntries()) {
    if (except !== undefined && keyOf(entry) === keyOf(except)) continue;
    try {
      await saveEntry(entry);
      release(entry);
    } catch {
      // It stays held.
    }
  }
}
