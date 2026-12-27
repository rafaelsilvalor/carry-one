import { resultOf, transact } from './database';
import { compare } from './join';
import { orderOf } from './order';
import { runFormat } from './runFormat';
import { hasOrder, ordered } from './saveEntry';
import { keyOf, trainingFormat, type Entry } from './trainingFormat';

export interface History {
  entries: Entry[];
  /** How many entries are stored but damaged. They stay there. */
  unreadable: number;
  /** Anything of the Training, damaged entries included. */
  hasTraining: boolean;
}

/**
 * Everything on this device, together with `held`: what could not be saved yet, the oldest first. The
 * longer part of a run takes the place of the one that is stored.
 */
export function readHistory(held: readonly Entry[]): Promise<History> {
  return transact('readonly', async (stores) => {
    const runs = await resultOf<unknown[]>(stores.runs.getAll());
    const training = await resultOf<unknown[]>(stores.training.getAll());
    const readable = [
      ...runs.map((run) => runFormat.safeParse(run).data),
      ...training.map((entry) => trainingFormat.safeParse(entry).data),
    ].filter((entry) => entry !== undefined);
    const known = new Map<string, Entry>(readable.map((entry) => [keyOf(entry), entry]));
    for (const entry of held) {
      const key = keyOf(entry);
      const before = known.get(key);
      if (compare(before, entry) !== 'added') continue;
      const place = before !== undefined && hasOrder(before) ? (before.order ?? before.endedAt) : undefined;
      known.set(key, hasOrder(entry) ? ordered(entry, await orderOf(stores, key, entry.endedAt, place)) : entry);
    }
    const entries = [...known.values()];
    return {
      entries,
      unreadable: runs.length + training.length - readable.length,
      hasTraining: training.length > 0 || entries.some((entry) => 'kind' in entry),
    };
  });
}
