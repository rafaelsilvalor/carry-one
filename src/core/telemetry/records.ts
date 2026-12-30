import { engineVersion } from '../engine/questionList';
import type { RulesVersion } from '../scenario/fingerprint';

/** How many of the last runs the screen shows. */
export const shownRuns = 10;

/** A run that can set a record, with the rules that it had. */
export interface ScoredRun {
  /** Grows from a run to the ones made after it. */
  order: number;
  result: { scenario: RulesVersion; engineVersion: number; countsForRecord: boolean; total: number };
}

export interface RunRecords {
  /** `null` before the first run with points: there would be nothing to beat. */
  record: number | null;
  /** The totals of the last whole runs, the oldest first. */
  last: readonly number[];
}

/** Only runs with exactly these rules, and the engine of today: docs/adr/0011. The order of the runs does not matter. */
export function recordsOf({ id, version, fingerprint }: RulesVersion, runs: readonly ScoredRun[]): RunRecords {
  const totals = runs
    .filter(({ result: { scenario, countsForRecord, engineVersion: engine } }) => {
      const isSame = scenario.id === id && scenario.version === version && scenario.fingerprint === fingerprint;
      return isSame && countsForRecord && engine === engineVersion;
    })
    .toSorted((a, b) => a.order - b.order)
    .map(({ result }) => result.total);
  const best = totals.reduce((highest, total) => Math.max(highest, total), 0);
  return { record: best === 0 ? null : best, last: totals.slice(-shownRuns) };
}
