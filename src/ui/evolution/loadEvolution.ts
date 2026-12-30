import type { RulesVersion } from '../../core/scenario/fingerprint';
import type { TrainingRules } from '../../core/scenario/format';
import { calendarDay } from '../../storage/calendarDay';
import { readEvolution, type KnownEvolution } from '../../storage/evolution';
import { heldEntries, saveEarlier } from '../result/unsaved';

/** Counts what could not be saved on this page too, as `loadProgress`. It rejects with a `StorageError`. */
export async function loadEvolution(training: TrainingRules, runs: readonly RulesVersion[]): Promise<KnownEvolution> {
  await saveEarlier();
  return readEvolution(training, runs, calendarDay(new Date()), heldEntries());
}
