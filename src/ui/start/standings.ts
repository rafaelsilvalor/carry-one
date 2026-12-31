import { useEffect, useState } from 'react';
import type { TrainingProgress } from '../../core/engine/trainingProgress';
import type { ClimbScenario, Scenario, SprintScenario, TrainingScenario } from '../../core/scenario/loadScenario';
import type { StorageFailure } from '../../storage/database';
import { readRecordReached } from '../recordTotal';
import { saveEarlier } from '../result/unsaved';
import { failureOf } from '../screenText';
import { loadProgress } from '../training/keepTraining';
import { levelNumber } from '../training/trainingView';

/** What the person has got to so far: the best total of a Climb or of a Sprint, or the level of the Training. */
export interface Standing {
  kind: 'record' | 'level';
  /** `null` before the first run. */
  value: number | null;
  /** Of a record of the Climb: where that run ended. */
  rung?: number | undefined;
}

/** By the id of the scenario. One that could not be read is not there. */
export type Standings = ReadonlyMap<string, Standing>;

export interface KnownTraining {
  training: TrainingScenario;
  progress: TrainingProgress;
  hasStarted: boolean;
}

interface StandingsRead {
  standings: Standings;
  /** Of the records. The Training says its own when the person goes there. */
  failure: StorageFailure | null;
  /** It comes after the records. */
  known?: KnownTraining | undefined;
}

type RecordRun = ClimbScenario | SprintScenario;

/** Null until the records are read. `readAgain` keeps what is on the screen, and `retry` starts from nothing. */
export function useStandings(runs: readonly RecordRun[], training: TrainingScenario | undefined): { read: StandingsRead | null; readAgain(): void; retry(): void } {
  const [read, setRead] = useState<StandingsRead | null>(null);
  /** Another number reads them again. */
  const [reading, setReading] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    const readAll = async () => {
      // First, or a run that could not be saved would be missing from the record.
      await saveEarlier();
      const { standings, failure } = await readRecords(runs);
      if (!isCurrent) return;
      setRead((before) => ({ ...before, standings: new Map([...(before?.standings ?? []), ...standings]), failure }));
      // After the records are on the screen: it goes through every run, and takes longer with the years.
      const known = training === undefined ? undefined : await readTraining(training);
      if (!isCurrent || known === undefined) return;
      const level: Standing = { kind: 'level', value: known.hasStarted ? levelNumber(known.training, known.progress.level) : null };
      setRead((now) => now && { ...now, standings: new Map([...now.standings, [known.training.id, level]]), known });
    };
    void readAll();
    return () => {
      isCurrent = false;
    };
  }, [runs, training, reading]);

  const readAgain = () => setReading((count) => count + 1);
  return {
    read,
    readAgain,
    retry() {
      setRead(null);
      readAgain();
    },
  };
}

/** It never rejects: what can be read shows, also when the rest cannot. */
async function readRecords(runs: readonly Scenario[]): Promise<StandingsRead> {
  const standings = new Map<string, Standing>();
  let failure: StorageFailure | null = null;
  await Promise.all(
    runs.map(async (scenario) => {
      if (scenario.run === 'training') return;
      try {
        const record = await readRecordReached(scenario);
        standings.set(scenario.id, { kind: 'record', value: record?.total ?? null, rung: record?.rung });
      } catch (error) {
        failure = failureOf(error);
      }
    }),
  );
  return { standings, failure };
}

/** Never rejects: without it, the line goes without a level, and the Training says why. */
async function readTraining(training: TrainingScenario): Promise<KnownTraining | undefined> {
  try {
    const { hasStarted, progress } = await loadProgress(training);
    return { training, progress, hasStarted };
  } catch {
    return undefined;
  }
}
