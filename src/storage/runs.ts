import { engineVersion } from '../core/engine/questionList';
import type { RulesVersion } from '../core/scenario/fingerprint';
import { resultOf, transact } from './database';
import { readFile, writeFile, type ImportError } from './historyFile';
import { joinRuns, joinTraining, type Joined } from './join';
import { checkRun, type StoredRun } from './runFormat';
import { trainingFormat } from './trainingFormat';

/** The counts are of runs of any kind. */
export type Imported = ({ ok: true } & Joined) | { ok: false; errors: ImportError[] };

// Every function here rejects with a `StorageError` when the browser blocks the storage, has no
// space left or fails: the screen has to tell the person.

/**
 * Keeps a finished run. Saving it again changes nothing. A whole `EndedClimb` fits, plus an id
 * and a date: `saveRun({ id, endedAt, ...climb })`.
 */
export async function saveRun(run: StoredRun): Promise<void> {
  const checked = checkRun(run);
  const { conflicting } = await transact('readwrite', (stores) => joinRuns(stores, [checked]));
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
   * What is stored of the Training but damaged. It stays on the device and out of the file, because
   * importing refuses a file with any error.
   */
  unreadable: number;
}

/** Every run and the progress of the Training in one file. `today` only names it. */
export async function exportRuns(today: Date): Promise<Exported> {
  const [runs, stored] = await transact('readonly', async (stores) => {
    return [await resultOf<StoredRun[]>(stores.runs.getAll()), await resultOf<unknown[]>(stores.training.getAll())] as const;
  });
  const training = stored.map((entry) => trainingFormat.safeParse(entry).data).filter((entry) => entry !== undefined);
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  // .gitignore and the settings of the agents know this suffix: it holds training data.
  const name = `carry-one-${day.map((part) => String(part).padStart(2, '0')).join('-')}.carryone.json`;
  return { name, text: writeFile({ runs, training }), unreadable: stored.length - training.length };
}

/** Joins the runs of a file to the stored ones. A file with any error changes nothing. */
export async function importRuns(text: string): Promise<Imported> {
  const file = readFile(text);
  if ('errors' in file) return { ok: false, ...file };
  // In one transaction, so an import that fails halfway leaves nothing.
  const [runs, training] = await transact('readwrite', async (stores) => {
    return [await joinRuns(stores, file.runs), await joinTraining(stores, file.training)] as const;
  });
  return {
    ok: true,
    added: runs.added + training.added,
    unchanged: runs.unchanged + training.unchanged,
    conflicting: [...runs.conflicting, ...training.conflicting],
  };
}
