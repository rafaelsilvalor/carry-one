import { resultOf, type Stores } from './database';

/** Runs that already have an order and are not stored, because saving them failed. */
const waiting = new Map<string, number>();

/**
 * Where a run comes among the others: its end or, when the clock went back, right after every run
 * already here. Asked again, it keeps its place, so a run saved late does not pass the ones that came
 * after it. `stored` is the order of an earlier part of the same run.
 */
export async function orderOf(stores: Stores, key: string, endedAt: number, stored?: number): Promise<number> {
  const known = waiting.get(key) ?? stored;
  const last = known === undefined ? Math.max(await lastOrder(stores), ...waiting.values()) : known - 1;
  // An edited file can bring the largest number there is.
  const order = Math.min(Math.max(endedAt, last + 1), Number.MAX_SAFE_INTEGER);
  waiting.set(key, order);
  return order;
}

/** Call it once the run is stored: from then on the store knows its order. */
export function forgetOrder(key: string): void {
  waiting.delete(key);
}

async function lastOrder({ runs, training }: Stores): Promise<number> {
  let last = -1;
  for (const store of [runs, training]) {
    for (const name of ['by_end', 'by_order']) {
      // Damaged entries can have anything there.
      const numbers = IDBKeyRange.bound(0, Number.MAX_SAFE_INTEGER);
      const cursor = await resultOf(store.index(name).openKeyCursor(numbers, 'prev'));
      if (cursor !== null) last = Math.max(last, cursor.key as number);
    }
  }
  return last;
}
