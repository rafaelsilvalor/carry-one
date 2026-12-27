import type { TrainingRules } from '../../core/scenario/format';
import type { Training } from '../../core/engine/training';
import type { TargetTimeOffer } from '../../core/engine/trainingProgress';
import type { StorageFailure } from '../../storage/database';
import { askToKeepData } from '../../storage/persistence';
import { hasRunsBesidesTests } from '../../storage/runs';
import { saveEntry } from '../../storage/saveEntry';
import {
  offerEntry,
  placementEntry,
  readProgress,
  trainingEntry,
  type KnownProgress,
  type Placement,
} from '../../storage/training';
import type { Entry } from '../../storage/trainingFormat';
import { heldEntries, hold, longest, release, saveEarlier } from '../result/unsaved';
import { failureOf } from '../screenText';

export interface TrainingKept {
  /** `null` when it was saved. Otherwise, each later save on this page tries it again. */
  failure: StorageFailure | null;
  /**
   * True after the first run on this device, if the browser does not promise to keep it. A placement test
   * does not count as the first, because it can be abandoned before the browser is asked.
   */
  mayLose: Promise<boolean>;
  retry(): Promise<TrainingKept>;
}

/** Call it at the end, and in the middle to lose less if the page closes. It never rejects. */
export function keepTraining(run: Training): Promise<TrainingKept> {
  return keep(trainingEntry(run, Date.now()));
}

/** Call it when the person takes an offer. It never rejects. */
export function keepOffer(run: Training, offer: TargetTimeOffer): Promise<TrainingKept> {
  return keep(offerEntry(run, offer));
}

/**
 * Call it when the placement test stops or the person leaves it, and after each answer with `isOver`
 * false, to lose nothing if the page closes. It never rejects.
 */
export function keepPlacement(placement: Omit<Placement, 'endedAt'>, { isOver = true } = {}): Promise<TrainingKept> {
  return keep(placementEntry({ ...placement, endedAt: Date.now() }), isOver);
}

/**
 * Call it before each run of the Training. What could not be saved on this page counts too, so a full
 * disk does not take the person back. It rejects with a `StorageError` when nothing can be read.
 */
export async function loadProgress(rules: TrainingRules): Promise<KnownProgress> {
  await saveEarlier();
  return readProgress(rules, heldEntries());
}

/** `null` is a run without answers: there is nothing to save. */
async function keep(entry: Entry | null, mayAsk = true): Promise<TrainingKept> {
  const retry = () => keep(entry, mayAsk);
  const nothing = Promise.resolve(false);
  if (entry === null) return { failure: null, mayLose: nothing, retry };
  try {
    const isFirst = !(await hasRunsBesidesTests());
    // First, because what is stored later comes later in the progress.
    await saveEarlier(entry);
    const whole = longest(entry);
    await saveEntry(whole);
    release(whole);
    // Not awaited here: the browser may ask the person.
    const mayLose = isFirst && mayAsk ? askToKeepData().then((answer) => answer !== 'granted') : nothing;
    return { failure: null, mayLose, retry };
  } catch (error) {
    hold(entry);
    return { failure: failureOf(error), mayLose: nothing, retry };
  }
}
