import type { TrainingRules } from '../core/scenario/format';
import { leaveTraining, type Training } from '../core/engine/training';
import { progressFrom, type PastRun } from '../core/engine/trainingHistory';
import { shortestTargetTime, type TargetTimeOffer, type TrainingProgress } from '../core/engine/trainingProgress';
import type { Look } from './answerFormat';
import { calendarDay } from './calendarDay';
import { readHistory, type History } from './readHistory';
import type { StoredRun } from './runFormat';
import { hasOrder } from './saveEntry';
import { keyOf, type Entry, type StoredPlacement, type StoredTraining } from './trainingFormat';

/**
 * A run of the Training to store, with what it did to the progress. It can be stored in the middle too,
 * so closing the game loses only what came after. `null` without answers: there is nothing to keep.
 * `look` is the one when the run started.
 */
export function trainingEntry(run: Training, endedAt: number, look?: Look): StoredTraining | null {
  const { startedFrom, progress, today, moves, answers, result } = leaveTraining(run);
  if (answers.length === 0) return null;
  return {
    kind: 'training',
    endedAt,
    day: today,
    ...(look === undefined ? {} : { look }),
    result,
    before: { level: startedFrom.level, mastered: startedFrom.mastered },
    after: { level: progress.level, mastered: progress.mastered, counting: progress.counting },
    moves,
    answers,
  };
}

/** An offer that the person took from this run. */
export function offerEntry({ seed }: Pick<Training, 'seed'>, { level, targetTime }: TargetTimeOffer): StoredTraining {
  return { kind: 'offer', seed, level, targetTime };
}

export type Placement = Omit<StoredPlacement, 'kind' | 'order'>;

/** A placement test, whole or left in the middle. `null` without answers. */
export function placementEntry(placement: Placement): StoredTraining | null {
  if (placement.answers.length === 0) return null;
  // The type lets a level be there without a time.
  const times = Object.entries(placement.targetTimes).flatMap(([level, time]: [string, number | undefined]) =>
    time === undefined ? [] : [[level, Math.max(time, shortestTargetTime)] as const],
  );
  return { ...placement, targetTimes: Object.fromEntries(times) as StoredPlacement['targetTimes'], kind: 'placement' };
}

export interface KnownProgress {
  /** What to start a run of the Training with. */
  progress: TrainingProgress;
  /** False until the first Training or placement test: the time to offer the test. */
  hasStarted: boolean;
  /** Whether any placement test was answered here, even one left in the middle. */
  hasTested: boolean;
  /** Runs and offers that are stored but damaged. They stay there, and the progress goes without them. */
  unreadable: number;
}

/**
 * Worked out from every run on this device, those of the Climb and of the Sprint included: docs/adr/0020. `held` is what
 * could not be saved yet, the oldest first. Rejects with a `StorageError`, as in runs.ts.
 */
export async function readProgress(rules: TrainingRules, held: readonly Entry[] = []): Promise<KnownProgress> {
  return progressIn(await readHistory(held), rules);
}

/** As `readProgress`, for who already has the history. */
export function progressIn({ entries, unreadable, hasTraining }: History, rules: TrainingRules): KnownProgress {
  return {
    progress: progressFrom(rules, {
      runs: entries.filter(hasOrder).map(pastRun),
      offers: entries.filter((entry) => 'kind' in entry && entry.kind === 'offer'),
    }),
    hasStarted: hasTraining,
    hasTested: entries.some((entry) => 'kind' in entry && entry.kind === 'placement'),
    unreadable,
  };
}

export function pastRun(entry: Exclude<Entry, { kind: 'offer' }>): PastRun {
  const place = { id: keyOf(entry), order: entry.order ?? entry.endedAt };
  if (!('kind' in entry)) return { kind: 'climb', ...place, day: entry.day ?? likelyDay(entry), answers: entry.answers };
  if (entry.kind === 'sprint') return { kind: 'sprint', ...place, day: entry.day, answers: entry.answers };
  return entry.kind === 'training' ? { ...entry, ...place, offers: entry.result.offers } : { ...entry, ...place };
}

/** For runs from before the day was stored: the end, less the time of the answers. */
function likelyDay({ endedAt, answers }: StoredRun): number {
  const playedMs = answers.reduce((total, { attempt }) => total + attempt.latencyMs, 0);
  return calendarDay(new Date(Math.max(0, endedAt - playedMs)));
}
