import { resultOf, type Stores } from './database';
import { isLaterPart, isOfTraining, keyOf, recordRunFormat, trainingFormat, type Entry } from './trainingFormat';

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
    const data: unknown = await resultOf(store.get(keyOf(entry)));
    const stored = readAs(entry, data);
    // A shorter copy does not repair a damaged run: some of its answers would be lost.
    const isShorter = stored === undefined && countAnswers(data) > countAnswers(entry);
    const news = isShorter ? 'conflicting' : compare(stored, entry);
    if (news === 'added') {
      // `add` never takes the place of anything, so only a repair or a longer run uses `put`.
      const write = data === undefined ? 'add' : 'put';
      await resultOf(store[write](entry, key));
    }
    if (news === 'conflicting') joined.conflicting.push(keyOf(entry));
    else if (!('kind' in entry && entry.kind === 'offer')) joined[news] += 1;
  }
  return joined;
}

/** What is stored in the place of this entry. `undefined` also when it is damaged. */
export async function storedAs(stores: Stores, entry: Entry): Promise<Entry | undefined> {
  return readAs(entry, await resultOf(placeOf(stores, entry).store.get(keyOf(entry))));
}

function readAs(entry: Entry, data: unknown): Entry | undefined {
  return (isOfTraining(entry) ? trainingFormat : recordRunFormat).safeParse(data).data;
}

/** Zero when there is no list of answers to count. */
function countAnswers(data: unknown): number {
  return typeof data === 'object' && data !== null && 'answers' in data && Array.isArray(data.answers) ? data.answers.length : 0;
}

/** The runs of the Climb and of the Sprint have their key inside, as the first version of the database made them. */
function placeOf({ runs, training }: Stores, entry: Entry): { store: IDBObjectStore; key: string | undefined } {
  return isOfTraining(entry) ? { store: training, key: keyOf(entry) } : { store: runs, key: undefined };
}

/**
 * What `entry` is to the one stored in its place. A run of the Training can come twice, first stored
 * in the middle and then whole: the later part is the news.
 */
export function compare(stored: Entry | undefined, entry: Entry): keyof Joined {
  if (stored === undefined) return 'added';
  // Only the Training and its test are stored in the middle.
  if (!isOfTraining(stored) || !isOfTraining(entry) || stored.kind === 'offer' || entry.kind === 'offer') {
    return isSame({ ...stored, order: 0 }, { ...entry, order: 0 }) ? 'unchanged' : 'conflicting';
  }
  const [shorter, longer] = stored.answers.length < entry.answers.length ? [stored, entry] : [entry, stored];
  const isStart = isSame(shorter.answers, longer.answers.slice(0, shorter.answers.length));
  if (!isStart) return 'conflicting';
  if (longer.answers.length > shorter.answers.length) return longer === entry ? 'added' : 'unchanged';
  // Storing it again, as React does with effects, only brings another time of the end.
  const timeless = { endedAt: 0, order: 0 };
  if (stored.kind === 'training' && entry.kind === 'training' && stored.result.outcome !== entry.result.outcome) {
    // The person left with a question open after the time: the last answer was already stored.
    const result = { ...entry.result, outcome: stored.result.outcome };
    if (!isSame({ ...stored, ...timeless }, { ...entry, ...timeless, result })) return 'conflicting';
    return isLaterPart(entry, stored) ? 'added' : 'unchanged';
  }
  return isSame({ ...stored, ...timeless }, { ...entry, ...timeless }) ? 'unchanged' : 'conflicting';
}

/** Compares plain data. The order of the keys does not count. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const other = new Map(Object.entries(b));
  const entries = Object.entries(a);
  return entries.length === other.size && entries.every(([key, value]) => other.has(key) && isSame(value, other.get(key)));
}
