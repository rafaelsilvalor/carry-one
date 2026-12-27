import type { TrainingRules } from '../../core/scenario/format';
import type { Training } from '../../core/engine/training';
import type { TargetTimeOffer } from '../../core/engine/trainingProgress';
import type { StorageFailure } from '../../storage/database';
import { askToKeepData } from '../../storage/persistence';
import { hasRuns } from '../../storage/runs';
import { readProgress, saveOffer, savePlacement, saveTraining, type KnownProgress } from '../../storage/training';
import type { StoredPlacement } from '../../storage/trainingFormat';
import { hold, release, saveEarlier } from '../result/unsaved';
import { failureOf } from '../screenText';

export interface TrainingKept {
  /** `null` when it was saved. Otherwise, each later save on this page tries it again. */
  failure: StorageFailure | null;
  /** True once, after the first run on this device, if the browser does not promise to keep it. */
  mayLose: Promise<boolean>;
  retry(): Promise<TrainingKept>;
}

/** Call it at the end, and in the middle to lose less if the page closes. It never rejects. */
export function keepTraining(run: Training): Promise<TrainingKept> {
  const endedAt = Date.now();
  return keep(`training:${run.seed}`, () => saveTraining(run, endedAt));
}

/** Call it when the person takes an offer. It never rejects. */
export function keepOffer(run: Training, offer: TargetTimeOffer): Promise<TrainingKept> {
  return keep(`offer:${offer.level}:${run.seed}`, () => saveOffer(run, offer));
}

/** Call it when the placement test stops, and also when the person leaves it. It never rejects. */
export function keepPlacement(placement: Omit<StoredPlacement, 'kind' | 'endedAt'>): Promise<TrainingKept> {
  const endedAt = Date.now();
  return keep(`placement:${placement.seed}`, () => savePlacement({ ...placement, endedAt }));
}

/** Call it before each run of the Training. It rejects with a `StorageError`. */
export async function loadProgress(rules: TrainingRules): Promise<KnownProgress> {
  await saveEarlier();
  return readProgress(rules);
}

async function keep(id: string, save: () => Promise<void>): Promise<TrainingKept> {
  const retry = () => keep(id, save);
  try {
    const isFirst = !(await hasRuns());
    await save();
    release(id);
    await saveEarlier(id);
    // Not awaited here: the browser may ask the person.
    const mayLose = isFirst ? askToKeepData().then((answer) => answer !== 'granted') : Promise.resolve(false);
    return { failure: null, mayLose, retry };
  } catch (error) {
    hold(id, save);
    return { failure: failureOf(error), mayLose: Promise.resolve(false), retry };
  }
}
