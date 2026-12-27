import { engineVersion } from '../core/engine/questionList';
import type { RulesVersion } from '../core/scenario/fingerprint';
import { resultOf, transact } from './database';
import { readFile, writeFile, type ImportError } from './historyFile';
import { join, type Joined } from './join';
import { runFormat, type StoredRun } from './runFormat';
import { saveEntry } from './saveEntry';
import { trainingFormat } from './trainingFormat';

/** The counts are of runs of any kind. */
export type Imported = ({ ok: true } & Joined) | { ok: false; errors: ImportError[] };

// Every function here rejects with a `StorageError` when the browser blocks the storage, has no
// space left or fails: the screen has to tell the person.

/**
 * Keeps a finished run. Saving it again changes nothing, and `order` is given here. A whole `EndedClimb` fits, plus an id
 * and a date: `saveRun({ id, endedAt, ...climb })`.
 */
export function saveRun(run: StoredRun): Promise<void> {
  return saveEntry(run);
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

/** False on a device that never kept a run of any kind. */
export function hasRuns(): Promise<boolean> {
  return transact('readonly', async ({ runs, training }) => {
    return (await resultOf(runs.count())) + (await resultOf(training.count())) > 0;
  });
}

export interface Exported {
  name: string;
  text: string;
  /**
   * How many entries are stored but damaged. They stay on the device and out of the file, because
   * importing refuses a file with any error.
   */
  unreadable: number;
}

/** Every run and the progress of the Training in one file. `today` only names it. */
export async function exportRuns(today: Date): Promise<Exported> {
  const [storedRuns, storedTraining] = await transact('readonly', async (stores) => {
    return [await resultOf<unknown[]>(stores.runs.getAll()), await resultOf<unknown[]>(stores.training.getAll())] as const;
  });
  const runs = storedRuns.map((run) => runFormat.safeParse(run).data).filter((run) => run !== undefined);
  const training = storedTraining.map((entry) => trainingFormat.safeParse(entry).data).filter((entry) => entry !== undefined);
  const unreadable = storedRuns.length - runs.length + storedTraining.length - training.length;
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  // .gitignore and the settings of the agents know this suffix: it holds training data.
  const name = `carry-one-${day.map((part) => String(part).padStart(2, '0')).join('-')}.carryone.json`;
  return { name, text: writeFile({ runs, training }), unreadable };
}

/** Joins the runs of a file to the stored ones. A file with any error changes nothing. */
export async function importRuns(text: string): Promise<Imported> {
  const file = readFile(text);
  if ('errors' in file) return { ok: false, ...file };
  // In one transaction, so an import that fails halfway leaves nothing.
  return { ok: true, ...(await transact('readwrite', (stores) => join(stores, [...file.runs, ...file.training]))) };
}
