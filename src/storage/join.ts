import { resultOf, type Stores } from './database';
import type { StoredRun } from './runFormat';
import { keyOf, trainingFormat, type StoredTraining } from './trainingFormat';

export interface Joined {
  added: number;
  unchanged: number;
  /** The ones already stored with another content. The stored run stays. */
  conflicting: string[];
}

export async function joinRuns({ runs: store }: Stores, runs: readonly StoredRun[]): Promise<Joined> {
  const joined: Joined = { added: 0, unchanged: 0, conflicting: [] };
  // One at a time, so a file with the same id twice meets its own first run.
  for (const run of runs) {
    const stored: unknown = await resultOf(store.get(run.id));
    if (stored === undefined) {
      await resultOf(store.add(run));
      joined.added += 1;
    } else if (isSame(stored, run)) joined.unchanged += 1;
    else joined.conflicting.push(run.id);
  }
  return joined;
}

/**
 * A run can come twice, first stored in the middle and then whole: the one with more answers stays.
 * Accepted offers are joined too, but they are no runs, so they are not counted.
 */
export async function joinTraining({ training: store }: Stores, entries: readonly StoredTraining[]): Promise<Joined> {
  const joined: Joined = { added: 0, unchanged: 0, conflicting: [] };
  for (const entry of entries) {
    const key = keyOf(entry);
    const news = compare(await resultOf(store.get(key)), entry);
    if (news === 'added') await resultOf(store.put(entry, key));
    if (news === 'conflicting') joined.conflicting.push(key);
    else if (entry.kind !== 'offer') joined[news] += 1;
  }
  return joined;
}

function compare(data: unknown, entry: StoredTraining): keyof Joined {
  // What is stored and cannot be read has nothing to lose to a good copy of itself.
  const { data: stored } = trainingFormat.safeParse(data);
  if (stored === undefined) return 'added';
  if (stored.kind === 'offer' || entry.kind === 'offer') return isSame(stored, entry) ? 'unchanged' : 'conflicting';
  const [shorter, longer] = stored.answers.length < entry.answers.length ? [stored, entry] : [entry, stored];
  const isStart = isSame(shorter.answers, longer.answers.slice(0, shorter.answers.length));
  if (!isStart) return 'conflicting';
  if (longer.answers.length > shorter.answers.length) return longer === entry ? 'added' : 'unchanged';
  // Storing it again, as React does with effects, only brings another time of the end.
  return isSame({ ...stored, endedAt: 0 }, { ...entry, endedAt: 0 }) ? 'unchanged' : 'conflicting';
}

/** Compares plain data. The order of the keys does not count. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const other = new Map(Object.entries(b));
  const entries = Object.entries(a);
  return entries.length === other.size && entries.every(([key, value]) => other.has(key) && isSame(value, other.get(key)));
}
