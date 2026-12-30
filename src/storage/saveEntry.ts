import { transact, type Stores } from './database';
import { join, storedAs, type Joined } from './join';
import { forgetOrder, orderOf } from './order';
import { checkRun } from './runFormat';
import { sprintFormat } from './sprintFormat';
import { isOfTraining, keyOf, trainingFormat, type Entry } from './trainingFormat';

/**
 * Keeps what was just played, after everything already on this device. Saving again changes nothing,
 * and the longer part of the same run stays. It throws what could not be exported and imported back.
 * `readFirst` sees what is stored before it, in the same transaction.
 */
export async function saveEntry(entry: Entry): Promise<void>;
export async function saveEntry<Before>(entry: Entry, readFirst: (stores: Stores) => Promise<Before>): Promise<Before>;
export async function saveEntry<Before>(entry: Entry, readFirst?: (stores: Stores) => Promise<Before>): Promise<Before | undefined> {
  const checked = check(entry);
  const key = keyOf(checked);
  const { before, conflicting } = await transact('readwrite', async (stores) => {
    const before = await readFirst?.(stores);
    return { before, ...(await add(stores)) };
  });
  forgetOrder(key);
  if (conflicting.length > 0) throw new Error(`Another content is already stored as ${key}`);
  return before;

  async function add(stores: Stores): Promise<Joined> {
    if (!hasOrder(checked)) return join(stores, [checked]);
    const stored = await storedAs(stores, checked);
    const place = stored !== undefined && hasOrder(stored) ? (stored.order ?? stored.endedAt) : undefined;
    const order = await orderOf(stores, key, checked.endedAt, place);
    return join(stores, [ordered(checked, order)]);
  }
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
