import type { EndedClimb } from '../../core/engine/climb';
import type { EndedSprint } from '../../core/engine/sprint';
import type { Look } from '../../storage/answerFormat';
import type { StorageFailure } from '../../storage/database';
import { askToKeepData } from '../../storage/persistence';
import type { StoredRun } from '../../storage/runFormat';
import { sprintEntry, type StoredSprint } from '../../storage/sprintFormat';
import { note } from '../../storage/notes';
import { saveRun } from '../../storage/runs';
import { randomId } from '../randomId';
import { readRecordTotal, recordReached } from '../recordTotal';
import { failureOf } from '../screenText';
import { isSprint } from './resultView';
import { hold, release, saveEarlier, takeRequest } from './unsaved';

export interface Kept {
  /** The record before this run. `undefined` when it could not be read. */
  record: number | null | undefined;
  /** `null` when the run was saved. */
  failure: StorageFailure | null;
}

export interface Keeping {
  kept: Promise<Kept>;
  /** True once, after the first run on this device, if the browser does not promise to keep it. */
  mayLose: Promise<boolean>;
  /** Same run and same id, so trying again never saves it twice. */
  retry(): Keeping;
}

const keepings = new WeakMap<EndedClimb | EndedSprint, Keeping>();

/**
 * Saves the run, once however many times it is called: the run screen calls it at the last answer
 * and the app again for the result, and React can repeat an effect. `null` when there is no answer
 * to keep. `day`, from `calendarDay`, and `look` are the ones when the run started.
 */
export function keepRun(run: EndedSprint, day: number, look?: Look): Keeping | null;
export function keepRun(run: EndedClimb, day?: number, look?: Look): Keeping | null;
export function keepRun(run: EndedClimb | EndedSprint, day?: number, look?: Look): Keeping | null {
  if (run.answers.length === 0) return null;
  const earlier = keepings.get(run);
  if (earlier !== undefined) return earlier;
  const keeping = keep(toStore(run, day, look));
  keepings.set(run, keeping);
  return keeping;
}

function toStore(run: EndedClimb | EndedSprint, day?: number, look?: Look): StoredRun | StoredSprint {
  const place = { id: randomId(4), endedAt: Date.now() };
  if (!isSprint(run)) return { ...place, day, look, result: run.result, answers: [...run.answers] };
  if (day === undefined) throw new Error('A Sprint needs the day it started');
  return sprintEntry(run, { ...place, day, look });
}

/** `known` is the record that an earlier try has read. */
function keep(run: StoredRun | StoredSprint, known?: Promise<Kept>): Keeping {
  const saving = save(run, known);
  return {
    kept: saving,
    // Apart from `kept`, because Firefox asks the person, and the result does not wait for that.
    mayLose: saving.then(async ({ failure, isFirst }) => {
      return failure === null && isFirst && (await askToKeepData()) !== 'granted';
    }),
    retry: () => keep(run, saving),
  };
}

async function save(run: StoredRun | StoredSprint, known?: Promise<Kept>): Promise<Kept & { isFirst: boolean }> {
  // At once, before anything that takes time: the person may close the page as soon as the run ends.
  note(run);
  let record = (await known)?.record;
  try {
    await saveEarlier(run);
    const before = await saveRun(run);
    release(run);
    // Read only once, so that trying again never celebrates twice.
    if (record === undefined) record = recordReached(before.record)?.total ?? null;
    return { record, failure: null, isFirst: takeRequest() || !before.hadRuns };
  } catch (error) {
    hold(run);
    // Without space to write, it can still be read.
    if (record === undefined) record = await readRecordTotal(run.result.scenario).catch(() => undefined);
    return { record, failure: failureOf(error), isFirst: false };
  }
}
