import { engineVersion } from '../core/engine/questionList';
import type { RulesVersion } from '../core/scenario/fingerprint';
import { resultOf, transact, type Stores } from './database';
import { readFile, writeFile, type ImportError } from './historyFile';
import { join, type Joined } from './join';
import { readHistory } from './readHistory';
import type { StoredRun } from './runFormat';
import { saveEntry } from './saveEntry';
import type { StoredSprint } from './sprintFormat';
import { isOfTraining, mayBeAbandoned, type Entry } from './trainingFormat';

/** The counts are of runs of any kind. */
export type Imported = ({ ok: true } & Joined) | { ok: false; errors: ImportError[] };

// Every function here rejects with a `StorageError` when the browser blocks the storage, has no
// space left or fails: the screen has to tell the person.

export interface Before {
  /** As `hasCompleteRuns`. */
  hadRuns: boolean;
  /** As `readRecord`. */
  record: StoredRun | StoredSprint | null;
}

/**
 * Keeps a finished run. Saving it again changes nothing, and `order` is given here. A whole `EndedClimb` fits, plus an id
 * and a date: `saveRun({ id, endedAt, ...climb })`. A Sprint comes from `sprintEntry`.
 * It tells what was here before it.
 */
export function saveRun(run: StoredRun | StoredSprint): Promise<Before> {
  return saveEntry(run, async (stores) => ({
    // Another tab may have saved this same run from its note.
    hadRuns: await hasComplete(stores, run.id),
    record: await recordIn(stores, run.result.scenario, run.id),
  }));
}

/**
 * The run with the highest total among the ones that count and can be compared: the same scenario,
 * version, fingerprint and `engineVersion`. On a tie, the oldest. See docs/adr/0011.
 */
export function readRecord(rules: RulesVersion): Promise<StoredRun | StoredSprint | null> {
  return transact('readonly', (stores) => recordIn(stores, rules));
}

async function recordIn({ byRulesAndTotal }: Stores, { id, version, fingerprint }: RulesVersion, except?: string): Promise<StoredRun | StoredSprint | null> {
  const rules = [id, version, fingerprint, engineVersion];
  let record: StoredRun | StoredSprint | null = null;
  // From the highest total down. A list sorts after every number, so `[]` closes the range.
  const request = byRulesAndTotal.openCursor(IDBKeyRange.bound(rules, [...rules, []]), 'prev');
  for (let cursor = await resultOf(request); cursor !== null; cursor = await resultOf(request)) {
    const run = cursor.value as StoredRun | StoredSprint;
    if (record !== null && run.result.total < record.result.total) break;
    if (run.id !== except && run.result.countsForRecord && (record === null || run.endedAt < record.endedAt)) record = run;
    cursor.continue();
  }
  return record;
}

/** False on a device that never kept a run of any kind. */
export function hasRuns(): Promise<boolean> {
  return transact('readonly', async ({ runs, training }) => {
    return (await resultOf(runs.count())) + (await resultOf(training.count())) > 0;
  });
}

/**
 * False while there is nothing here but placement tests and Trainings that stopped in the middle: any of
 * them may have been abandoned before the browser could be asked to keep the data. `except` is the key of
 * the run that is ending, which may already be stored.
 */
export function hasCompleteRuns(except?: string): Promise<boolean> {
  return transact('readonly', (stores) => hasComplete(stores, except));
}

async function hasComplete({ runs, training }: Stores, except?: string): Promise<boolean> {
  const isStored = except !== undefined && (await resultOf(runs.getKey(except))) !== undefined;
  if ((await resultOf(runs.count())) > (isStored ? 1 : 0)) return true;
  const request = training.openCursor();
  for (let cursor = await resultOf(request); cursor !== null; cursor = await resultOf(request)) {
    if (cursor.key !== except && !mayBeAbandoned(cursor.value)) return true;
    cursor.continue();
  }
  return false;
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

/**
 * Every run and the progress of the Training in one file. `today` only names it. `held` is what could
 * not be saved yet, the oldest first.
 */
export async function exportRuns(today: Date, held: readonly Entry[] = []): Promise<Exported> {
  const { entries, unreadable } = await readHistory(held);
  const runs = entries.filter((entry): entry is StoredRun => !('kind' in entry));
  const sprints = entries.filter((entry): entry is StoredSprint => 'kind' in entry && entry.kind === 'sprint');
  const training = entries.filter(isOfTraining);
  const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()];
  // .gitignore and the settings of the agents know this suffix: it holds training data.
  const name = `carry-one-${day.map((part) => String(part).padStart(2, '0')).join('-')}.carryone.json`;
  return { name, text: writeFile({ runs, sprints, training }), unreadable };
}

/** Joins the runs of a file to the stored ones. A file with any error changes nothing. */
export async function importRuns(text: string): Promise<Imported> {
  const file = readFile(text);
  if ('errors' in file) return { ok: false, ...file };
  // In one transaction, so an import that fails halfway leaves nothing.
  return { ok: true, ...(await transact('readwrite', (stores) => join(stores, [...file.runs, ...file.sprints, ...file.training]))) };
}
