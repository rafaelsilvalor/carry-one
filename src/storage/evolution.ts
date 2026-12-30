import { evolutionOf, type Evolution } from '../core/telemetry/evolution';
import { recordsOf, type RunRecords } from '../core/telemetry/records';
import type { RulesVersion } from '../core/scenario/fingerprint';
import type { TrainingRules } from '../core/scenario/format';
import { readHistory } from './readHistory';
import { hasOrder } from './saveEntry';
import { pastRun, progressIn, type KnownProgress } from './training';
import { isOfTraining, type Entry } from './trainingFormat';

export interface KnownEvolution extends Omit<KnownProgress, 'progress'> {
  evolution: Evolution;
  /** One for each of `scenarios`, in the same order. */
  records: RunRecords[];
}

/**
 * Everything that the Evolution shows, from every run on this device. `today` is from `calendarDay`, and
 * `held` is as in `readProgress`. Rejects with a `StorageError`, as in runs.ts.
 */
export async function readEvolution(
  rules: TrainingRules,
  scenarios: readonly RulesVersion[],
  today: number,
  held: readonly Entry[] = [],
): Promise<KnownEvolution> {
  const history = await readHistory(held);
  const { progress, ...known } = progressIn(history, rules);
  const runs = history.entries.filter(hasOrder);
  const scored = runs.flatMap((run) => (isOfTraining(run) ? [] : [{ order: run.order ?? run.endedAt, result: run.result }]));
  return {
    ...known,
    evolution: evolutionOf(rules, progress, runs.map((run) => ({ day: pastRun(run).day, answers: run.answers })), today, known.hasStarted),
    records: scenarios.map((scenario) => recordsOf(scenario, scored)),
  };
}
