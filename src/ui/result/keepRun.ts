import type { EndedClimb } from '../../core/engine/climb';
import type { StorageFailure } from '../../storage/database';
import { askToKeepData } from '../../storage/persistence';
import type { StoredRun } from '../../storage/runFormat';
import { hasRuns, saveRun } from '../../storage/runs';
import { randomId } from '../randomId';
import { readRecordTotal } from '../recordTotal';
import { failureOf } from '../screenText';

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

const keepings = new WeakMap<EndedClimb, Keeping>();

/**
 * Saves the run, once however many times it is called: React can repeat an effect, and a second
 * reading of the record would already find this run. `null` when there is no answer to keep.
 */
export function keepRun(run: EndedClimb): Keeping | null {
  if (run.answers.length === 0) return null;
  const earlier = keepings.get(run);
  if (earlier !== undefined) return earlier;
  const { result, answers } = run;
  const keeping = keep({ id: randomId(4), endedAt: Date.now(), result, answers: [...answers] });
  keepings.set(run, keeping);
  return keeping;
}

function keep(run: StoredRun): Keeping {
  const saving = save(run);
  return {
    kept: saving,
    // Apart from `kept`, because Firefox asks the person, and the result does not wait for that.
    mayLose: saving.then(async ({ failure, isFirst }) => {
      return failure === null && isFirst && (await askToKeepData()) !== 'granted';
    }),
    retry: () => keep(run),
  };
}

async function save(run: StoredRun): Promise<Kept & { isFirst: boolean }> {
  let record: Kept['record'];
  let isFirst = false;
  try {
    // Before saving, or this run could be its own record.
    record = await readRecordTotal(run.result.scenario);
    isFirst = !(await hasRuns());
    await saveRun(run);
    return { record, failure: null, isFirst };
  } catch (error) {
    return { record, failure: failureOf(error), isFirst };
  }
}
