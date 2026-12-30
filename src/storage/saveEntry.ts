import { transact } from './database';
import { join, storedAs } from './join';
import { forgetOrder, orderOf } from './order';
import { checkRun } from './runFormat';
import { sprintFormat } from './sprintFormat';
import { isOfTraining, keyOf, trainingFormat, type Entry } from './trainingFormat';

/**
 * Keeps what was just played, after everything already on this device. Saving again changes nothing,
 * and the longer part of the same run stays. It throws what could not be exported and imported back.
 */
export async function saveEntry(entry: Entry): Promise<void> {
  const checked = check(entry);
  const key = keyOf(checked);
  const { conflicting } = await transact('readwrite', async (stores) => {
    if (!hasOrder(checked)) return join(stores, [checked]);
    const stored = await storedAs(stores, checked);
    const before = stored !== undefined && hasOrder(stored) ? (stored.order ?? stored.endedAt) : undefined;
    const order = await orderOf(stores, key, checked.endedAt, before);
    return join(stores, [ordered(checked, order)]);
  });
  forgetOrder(key);
  if (conflicting.length > 0) throw new Error(`Another content is already stored as ${key}`);
}

function check(entry: Entry): Entry {
  if (isOfTraining(entry)) return trainingFormat.parse(entry);
  return 'kind' in entry ? sprintFormat.parse(entry) : checkRun(entry);
}

export type Ordered = Exclude<Entry, { kind: 'offer' }>;

/** An offer means the same whenever it was taken. */
export function hasOrder(entry: Entry): entry is Ordered {
  return !('kind' in entry && entry.kind === 'offer');
}

/** The end is enough while the clock only goes forward. */
export function ordered(entry: Ordered, order: number): Ordered {
  const placed = { ...entry, order };
  if (order === entry.endedAt) Reflect.deleteProperty(placed, 'order');
  return placed;
}
