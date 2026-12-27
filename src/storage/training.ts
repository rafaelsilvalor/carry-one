import type { TrainingRules } from '../core/scenario/format';
import { leaveTraining, type Training } from '../core/engine/training';
import { progressFrom, type PastRun } from '../core/engine/trainingHistory';
import type { TargetTimeOffer, TrainingProgress } from '../core/engine/trainingProgress';
import { calendarDay } from './calendarDay';
import { resultOf, transact } from './database';
import { joinTraining } from './join';
import { runFormat, type StoredRun } from './runFormat';
import { keyOf, trainingFormat, type StoredPlacement, type StoredTraining, type StoredTrainingRun } from './trainingFormat';

// As in runs.ts, a storage that fails rejects with a `StorageError`. Saving again changes nothing, so
// trying again is safe.

/**
 * Keeps a run of the Training, with what it did to the progress. It can be called in the middle too:
 * the store keeps the longest, so closing the game loses only what came after. A run without answers
 * is not kept.
 */
export async function saveTraining(run: Training, endedAt: number): Promise<void> {
  if (run.answers.length > 0) await save(storedRun(run, endedAt));
}

/** Keeps an offer that the person took from this run. */
export function saveOffer({ seed }: Pick<Training, 'seed'>, { level, targetTime }: TargetTimeOffer): Promise<void> {
  return save({ kind: 'offer', seed, level, targetTime });
}

/** Keeps a placement test, whole or left in the middle. Without answers, it is not kept. */
export async function savePlacement(placement: Omit<StoredPlacement, 'kind'>): Promise<void> {
  if (placement.answers.length > 0) await save({ ...placement, kind: 'placement' });
}

export interface KnownProgress {
  /** What to start a run of the Training with. */
  progress: TrainingProgress;
  /** False until the first Training or placement test: the time to offer the test. */
  hasStarted: boolean;
  /** Runs and offers that are stored but damaged. They stay there, and the progress goes without them. */
  unreadable: number;
}

/** Worked out from every run on this device, those of the Climb included: docs/adr/0020. */
export async function readProgress(rules: TrainingRules): Promise<KnownProgress> {
  const [runs, training] = await transact('readonly', async (stores) => [
    await resultOf<unknown[]>(stores.runs.getAll()),
    await resultOf<unknown[]>(stores.training.getAll()),
  ]);
  const climbs = runs.map((run) => runFormat.safeParse(run).data);
  const entries = training.map((entry) => trainingFormat.safeParse(entry).data);
  const past = [...climbs.filter(isReadable).map(pastClimb), ...entries.filter(isReadable).flatMap(pastTraining)];
  const offers = entries.filter((entry) => entry?.kind === 'offer');
  return {
    progress: progressFrom(rules, { runs: past, offers }),
    hasStarted: training.length > 0,
    unreadable: [...climbs, ...entries].filter((entry) => !isReadable(entry)).length,
  };
}

async function save(entry: StoredTraining): Promise<void> {
  // Throws when it could not be exported and imported back.
  const checked = trainingFormat.parse(entry);
  const { conflicting } = await transact('readwrite', (stores) => joinTraining(stores, [checked]));
  if (conflicting.length > 0) throw new Error(`Another content is already stored as ${conflicting.join()}`);
}

function storedRun(run: Training, endedAt: number): StoredTrainingRun {
  const { startedFrom, progress, today, moves, answers, result } = leaveTraining(run);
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

function pastClimb({ id, endedAt, day, answers }: StoredRun): PastRun {
  return { kind: 'climb', id, endedAt, day: day ?? likelyDay(endedAt, answers), answers };
}

/** For runs from before the day was stored: the end, less the time of the answers. */
function likelyDay(endedAt: number, answers: StoredRun['answers']): number {
  const playedMs = answers.reduce((total, { attempt }) => total + attempt.latencyMs, 0);
  return calendarDay(new Date(endedAt - playedMs));
}

function pastTraining(entry: StoredTraining): PastRun[] {
  switch (entry.kind) {
    case 'training':
      return [{ ...entry, id: keyOf(entry), offers: entry.result.offers }];
    case 'placement':
      return [{ ...entry, id: keyOf(entry) }];
    case 'offer':
      return [];
  }
}

function isReadable<T>(entry: T | undefined): entry is T {
  return entry !== undefined;
}
