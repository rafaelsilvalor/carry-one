import { resultOf, type Stores } from './database';
import { runFormat } from './runFormat';
import { keyOf, trainingFormat, type Entry } from './trainingFormat';

export interface Joined {
  added: number;
  unchanged: number;
  /** The ones already stored with another content. What is stored stays. */
  conflicting: string[];
}

/** Accepted offers are joined too, but they are no runs, so they are not counted. */
export async function join(stores: Stores, entries: readonly Entry[]): Promise<Joined> {
  const joined: Joined = { added: 0, unchanged: 0, conflicting: [] };
  // One at a time, so a file with the same run twice meets its own first one.
  for (const entry of entries) {
    const { store, key } = placeOf(stores, entry);
    const news = compare(await storedAs(stores, entry), entry);
    if (news === 'added') {
      // `add` never takes the place of anything, so only a repair or a longer run uses `put`.
      const write = (await resultOf(store.count(keyOf(entry)))) === 0 ? 'add' : 'put';
      await resultOf(store[write](entry, key));
    }
    if (news === 'conflicting') joined.conflicting.push(keyOf(entry));
    else if (!('kind' in entry && entry.kind === 'offer')) joined[news] += 1;
  }
  return joined;
}

/** What is stored in the place of this entry. `undefined` also when it is damaged: a good copy repairs it. */
export async function storedAs(stores: Stores, entry: Entry): Promise<Entry | undefined> {
  const stored: unknown = await resultOf(placeOf(stores, entry).store.get(keyOf(entry)));
  return ('kind' in entry ? trainingFormat : runFormat).safeParse(stored).data;
}

/** The runs of the Climb have their key inside, as the first version of the database made them. */
function placeOf({ runs, training }: Stores, entry: Entry): { store: IDBObjectStore; key: string | undefined } {
  return 'kind' in entry ? { store: training, key: keyOf(entry) } : { store: runs, key: undefined };
}

/**
 * What `entry` is to the one stored in its place. A run of the Training can come twice, first stored
 * in the middle and then whole: the one with more answers is the news.
 */
export function compare(stored: Entry | undefined, entry: Entry): keyof Joined {
  if (stored === undefined) return 'added';
  if (!('kind' in stored && 'kind' in entry) || stored.kind === 'offer' || entry.kind === 'offer') {
    return isSame({ ...stored, order: 0 }, { ...entry, order: 0 }) ? 'unchanged' : 'conflicting';
  }
  const [shorter, longer] = stored.answers.length < entry.answers.length ? [stored, entry] : [entry, stored];
  const isStart = isSame(shorter.answers, longer.answers.slice(0, shorter.answers.length));
  if (!isStart) return 'conflicting';
  if (longer.answers.length > shorter.answers.length) return longer === entry ? 'added' : 'unchanged';
  // Storing it again, as React does with effects, only brings another time of the end.
  const timeless = { endedAt: 0, order: 0 };
  return isSame({ ...stored, ...timeless }, { ...entry, ...timeless }) ? 'unchanged' : 'conflicting';
}

/** Compares plain data. The order of the keys does not count. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const other = new Map(Object.entries(b));
  const entries = Object.entries(a);
  return entries.length === other.size && entries.every(([key, value]) => other.has(key) && isSame(value, other.get(key)));
}
