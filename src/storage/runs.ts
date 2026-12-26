import { engineVersion } from '../core/engine/questionList';
import type { RulesVersion } from '../core/scenario/fingerprint';
import { resultOf, transact } from './database';
import { checkRun, readFile, writeFile, type ImportError, type StoredRun } from './runFormat';

export type Imported =
  /** `conflicting` has the ids already stored with another content. The stored run stays. */
  { ok: true; added: number; unchanged: number; conflicting: string[] } | { ok: false; errors: ImportError[] };

// Every function here rejects with a `StorageError` when the browser blocks the storage, has no
// space left or fails: the screen has to tell the person.

/**
 * Keeps a finished run. Saving it again changes nothing. A whole `EndedClimb` fits, plus an id
 * and a date: `saveRun({ id, endedAt, ...climb })`.
 */
export async function saveRun(run: StoredRun): Promise<void> {
  const { conflicting } = await merge([checkRun(run)]);
  if (conflicting.length > 0) throw new Error(`Another run already has the id ${run.id}`);
}

/**
 * The run with the highest total among the ones that count and can be compared: the same scenario,
 * version, fingerprint and `engineVersion`. On a tie, the oldest. See docs/adr/0011.
 */
export function readRecord({ id, version, fingerprint }: RulesVersion): Promise<StoredRun | null> {
  const rules = [id, version, fingerprint, engineVersion];
  return transact('readonly', async ({ byRulesAndTotal }) => {
    let record: StoredRun | null = null;
    // From the highest total down. A list sorts after every number, so `[]` closes the range.
    const request = byRulesAndTotal.openCursor(IDBKeyRange.bound(rules, [...rules, []]), 'prev');
    for (let cursor = await resultOf(request); cursor !== null; cursor = await resultOf(request)) {
      const run = cursor.value as StoredRun;
      if (record !== null && run.result.total < record.result.total) break;
      if (run.result.countsForRecord && (record === null || run.endedAt < record.endedAt)) record = run;
      cursor.continue();
    }
    return record;
  });
}

/** False on a device that never kept a run. */
export function hasRuns(): Promise<boolean> {
  return transact('readonly', async ({ store }) => (await resultOf(store.count())) > 0);
}

/** Every run in one file. `today` only names it. */
export async function exportRuns(today: Date): Promise<{ name: string; text: string }> {
  const runs = await transact('readonly', ({ store }) => resultOf<StoredRun[]>(store.getAll()));
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  // .gitignore and the settings of the agents know this suffix: it holds training data.
  const name = `carry-one-${day.map((part) => String(part).padStart(2, '0')).join('-')}.carryone.json`;
  return { name, text: writeFile(runs) };
}

/** Joins the runs of a file to the stored ones. A file with any error changes nothing. */
export async function importRuns(text: string): Promise<Imported> {
  const runs = readFile(text);
  return 'errors' in runs ? { ok: false, ...runs } : { ok: true, ...(await merge(runs)) };
}

function merge(runs: readonly StoredRun[]) {
  return transact('readwrite', async ({ store }) => {
    let added = 0;
    let unchanged = 0;
    const conflicting: string[] = [];
    // One at a time, so a file with the same id twice meets its own first run.
    for (const run of runs) {
      const stored: unknown = await resultOf(store.get(run.id));
      if (stored === undefined) {
        await resultOf(store.add(run));
        added += 1;
      } else if (isSame(stored, run)) unchanged += 1;
      else conflicting.push(run.id);
    }
    return { added, unchanged, conflicting };
  });
}

/** Compares plain data. The order of the keys does not count. */
function isSame(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b;
  const other = new Map(Object.entries(b));
  const entries = Object.entries(a);
  return entries.length === other.size && entries.every(([key, value]) => other.has(key) && isSame(value, other.get(key)));
}
