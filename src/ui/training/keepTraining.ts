import type { TrainingRules } from '../../core/scenario/format';
import type { Training } from '../../core/engine/training';
import type { TargetTimeOffer } from '../../core/engine/trainingProgress';
import type { Look } from '../../storage/answerFormat';
import type { StorageFailure } from '../../storage/database';
import { askToKeepData } from '../../storage/persistence';
import { note } from '../../storage/notes';
import { hasCompleteRuns } from '../../storage/runs';
import { saveEntry } from '../../storage/saveEntry';
import {
  offerEntry,
  placementEntry,
  readProgress,
  trainingEntry,
  type KnownProgress,
  type Placement,
} from '../../storage/training';
import { keyOf, trainingKey, type Entry } from '../../storage/trainingFormat';
import { heldEntries, hold, longest, release, saveEarlier, takeRequest } from '../result/unsaved';
import { failureOf } from '../screenText';

export interface TrainingKept {
  /** `null` when it was saved. Otherwise, each later save on this page tries it again. */
  failure: StorageFailure | null;
  /**
   * True after the first run on this device, if the browser does not promise to keep it. A placement test
   * or a Training left in the middle does not count as the first: the page may have closed before the
   * browser was asked.
   */
  mayLose: Promise<boolean>;
  retry(): Promise<TrainingKept>;
}

/**
 * Call it at the end, and after each answer with `isOver` false, to lose nothing if the page closes. `look`
 * is the one when the run started, the same in every call. It never rejects.
 */
export function keepTraining(run: Training, { isOver = true, look }: { isOver?: boolean; look?: Look | undefined } = {}): Promise<TrainingKept> {
  return keep(trainingEntry(run, Date.now(), look), isOver);
}

/**
 * Call it when the person takes an offer. It never rejects. While the run that made the offer is not
 * saved, it is still a failure, and trying again takes both.
 */
export async function keepOffer(run: Training, offer: TargetTimeOffer): Promise<TrainingKept> {
  const taken = offerEntry(run, offer);
  // At once, as in `keep`: the run before it takes time.
  note(taken);
  const held = heldEntries().find((entry) => keyOf(entry) === trainingKey(run.seed));
  // First, because it came first.
  const runKept = held === undefined ? null : await keep(held);
  // Once the run is saved, it has already asked the browser what the offer would.
  const hasAsked = runKept !== null && runKept.failure === null;
  const offerKept = await keep(taken, !hasAsked);
  return {
    failure: runKept?.failure ?? offerKept.failure,
    mayLose: hasAsked ? runKept.mayLose : offerKept.mayLose,
    retry: () => keepOffer(run, offer),
  };
}

/**
 * Call it when the placement test stops or the person leaves it, and in the middle as `keepTraining`. It
 * never rejects.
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
  // At once, before anything that takes time: the person may close the page right after the answer.
  note(longest(entry));
  try {
    // Only at the end: in the middle, the request of the browser would come over a question.
    const isFirst = mayAsk && !(await hasCompleteRuns(keyOf(entry)));
    // First, because what is stored later comes later in the progress.
    await saveEarlier(entry);
    const whole = longest(entry);
    await saveEntry(whole);
    release(whole);
    // Not awaited here: the browser may ask the person.
    const mayLose = (mayAsk && takeRequest()) || isFirst ? askToKeepData().then((answer) => answer !== 'granted') : nothing;
    return { failure: null, mayLose, retry };
  } catch (error) {
    hold(entry);
    return { failure: failureOf(error), mayLose: nothing, retry };
  }
}
