import type { TrainingRules } from '../core/scenario/format';
import { leaveTraining, type Training } from '../core/engine/training';
import { progressFrom, type PastRun } from '../core/engine/trainingHistory';
import { shortestTargetTime, type TargetTimeOffer, type TrainingProgress } from '../core/engine/trainingProgress';
import { calendarDay } from './calendarDay';
import { resultOf, transact } from './database';
import { compare } from './join';
import { orderOf } from './order';
import { runFormat, type StoredRun } from './runFormat';
import { hasOrder, ordered } from './saveEntry';
import { keyOf, trainingFormat, type Entry, type StoredPlacement, type StoredTraining } from './trainingFormat';

/**
 * A run of the Training to store, with what it did to the progress. It can be stored in the middle too,
 * so closing the game loses only what came after. `null` without answers: there is nothing to keep.
 */
export function trainingEntry(run: Training, endedAt: number): StoredTraining | null {
  const { startedFrom, progress, today, moves, answers, result } = leaveTraining(run);
  if (answers.length === 0) return null;
  return {
    kind: 'training',
    endedAt,
    day: today,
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
  const times = Object.entries(placement.targetTimes).map(([level, time]) => [level, Math.max(time, shortestTargetTime)]);
  return { ...placement, targetTimes: Object.fromEntries(times) as StoredPlacement['targetTimes'], kind: 'placement' };
}

export interface KnownProgress {
  /** What to start a run of the Training with. */
  progress: TrainingProgress;
  /** False until the first Training or placement test: the time to offer the test. */
  hasStarted: boolean;
  /** Runs and offers that are stored but damaged. They stay there, and the progress goes without them. */
  unreadable: number;
}

/**
 * Worked out from every run on this device, those of the Climb included: docs/adr/0020. `held` is what
 * could not be saved yet, the oldest first. Rejects with a `StorageError`, as in runs.ts.
 */
export async function readProgress(rules: TrainingRules, held: readonly Entry[] = []): Promise<KnownProgress> {
  const [stored, late, isNew] = await transact('readonly', async (stores) => {
    const runs = await resultOf<unknown[]>(stores.runs.getAll());
    const training = await resultOf<unknown[]>(stores.training.getAll());
    const entries = [
      ...runs.map((run) => runFormat.safeParse(run).data),
      ...training.map((entry) => trainingFormat.safeParse(entry).data),
    ];
    const known = new Map(entries.filter((entry) => entry !== undefined).map((entry) => [keyOf(entry), entry]));
    const waiting: Entry[] = [];
    for (const entry of held) {
      const before = known.get(keyOf(entry));
      if (compare(before, entry) !== 'added') continue;
      const place = before !== undefined && hasOrder(before) ? (before.order ?? before.endedAt) : undefined;
      waiting.push(hasOrder(entry) ? ordered(entry, await orderOf(stores, keyOf(entry), entry.endedAt, place)) : entry);
    }
    return [entries, waiting, training.length === 0] as const;
  });
  const readable = stored.filter((entry) => entry !== undefined);
  // The longer part of a run takes the place of the one that is stored.
  const entries = [...new Map([...readable, ...late].map((entry) => [keyOf(entry), entry])).values()];
  return {
    progress: progressFrom(rules, {
      runs: entries.filter(hasOrder).map(pastRun),
      offers: entries.filter((entry) => 'kind' in entry && entry.kind === 'offer'),
    }),
    hasStarted: !isNew || late.some((entry) => 'kind' in entry),
    unreadable: stored.length - readable.length,
  };
}

function pastRun(entry: Exclude<Entry, { kind: 'offer' }>): PastRun {
  const place = { id: keyOf(entry), order: entry.order ?? entry.endedAt };
  if (!('kind' in entry)) return { kind: 'climb', ...place, day: entry.day ?? likelyDay(entry), answers: entry.answers };
  return entry.kind === 'training' ? { ...entry, ...place, offers: entry.result.offers } : { ...entry, ...place };
}

/** For runs from before the day was stored: the end, less the time of the answers. */
function likelyDay({ endedAt, answers }: StoredRun): number {
  const playedMs = answers.reduce((total, { attempt }) => total + attempt.latencyMs, 0);
  return calendarDay(new Date(Math.max(0, endedAt - playedMs)));
}
