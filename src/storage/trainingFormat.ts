import { z } from 'zod';
import type { SkillTag } from '../core/engine/question';
import { shortestTargetTime, type LevelMove } from '../core/engine/trainingProgress';
import { attempt, checkSums, count, day, duration, instant, look, order, origin, question, skillTag, stats, trainingAttempt } from './answerFormat';
import { runFormat, type StoredRun } from './runFormat';
import { sprintFormat, type StoredSprint } from './sprintFormat';

const seed = z.string().min(1);
/** The game never writes a shorter one. The longest comes from the answers of a placement test. */
const targetTime = duration.min(shortestTargetTime);
const levels = z.array(skillTag).readonly();

const run = z
  .strictObject({
    kind: z.literal('training'),
    endedAt: instant,
    order,
    day,
    look,
    result: z.strictObject({
      ...origin,
      seed,
      outcome: z.enum(['time', 'left']),
      countsForRecord: z.literal(false),
      ...stats,
      offers: z.array(z.strictObject({ level: skillTag, targetTime })).readonly(),
    }),
    /** The progress that the run started from and the one it ended with, without what other entries say. */
    before: z.strictObject({ level: skillTag, mastered: levels }),
    after: z.strictObject({
      level: skillTag,
      mastered: levels,
      counting: z.array(z.strictObject({ isCorrect: z.boolean(), latencyMs: duration })).readonly(),
    }),
    moves: z.array(z.strictObject({ direction: z.enum(['up', 'down']), from: skillTag, to: skillTag })).readonly(),
    answers: z
      .array(z.strictObject({ part: z.enum(['weakPoint', 'recentMistakes', 'warmUp']), question, points: count, attempt: trainingAttempt }))
      .min(1)
      .readonly(),
  })
  .check(checkSums)
  .refine(({ before, moves, after }) => endOf(before.level, moves) === after.level, { path: ['after', 'level'] });

/** Follows the moves from a level. `null` when one of them starts somewhere else. */
function endOf(level: SkillTag, moves: readonly LevelMove[]): SkillTag | null {
  return moves.reduce<SkillTag | null>((at, { from, to }) => (from === at ? to : null), level);
}

const placement = z.strictObject({
  kind: z.literal('placement'),
  endedAt: instant,
  order,
  day,
  ...origin,
  seed,
  /** Where the Training starts. */
  level: skillTag,
  /** Of the levels that the person passed. */
  targetTimes: z.partialRecord(skillTag, targetTime),
  answers: z.array(z.strictObject({ question, attempt })).min(1).readonly(),
});

/** An offer that the person took. `seed` is of the run that made it. */
const offer = z.strictObject({ kind: z.literal('offer'), seed, level: skillTag, targetTime });

/** Each thing that changes the progress of the Training. The progress itself is not stored: docs/adr/0020. */
export const trainingFormat = z.discriminatedUnion('kind', [run, placement, offer]);

export type StoredTraining = z.infer<typeof trainingFormat>;
export type StoredTrainingRun = z.infer<typeof run>;
export type StoredPlacement = z.infer<typeof placement>;

/** Anything of the history. Only the runs of the Climb have no `kind`. */
export type Entry = StoredRun | StoredSprint | StoredTraining;

/** Whether it is of the Training, and not a run that can set a record. */
export function isOfTraining(entry: Entry): entry is StoredTraining {
  return 'kind' in entry && entry.kind !== 'sprint';
}

/** What is stored among the runs that can set a record. */
export const recordRunFormat = z.union([runFormat, sprintFormat]);

export function trainingKey(seed: string): string {
  return `training:${seed}`;
}

/** The same one on every device. Each run has an id or a seed of its own. */
export function keyOf(entry: Entry): string {
  if (!('kind' in entry)) return entry.id;
  switch (entry.kind) {
    case 'sprint':
      return entry.id;
    case 'training':
      return trainingKey(entry.result.seed);
    case 'placement':
      return `placement:${entry.seed}`;
    case 'offer':
      return `offer:${entry.level}:${entry.seed}`;
  }
}

/**
 * Whether `entry` is a later part of the run than `other`, both of the same run: it has more answers or,
 * with the same ones, only it says that the time was over when the person left.
 */
export function isLaterPart(entry: Entry, other: Entry): boolean {
  if (!('answers' in entry && 'answers' in other)) return false;
  if (entry.answers.length !== other.answers.length) return entry.answers.length > other.answers.length;
  return outcomeOf(entry) === 'time' && outcomeOf(other) === 'left';
}

function outcomeOf(entry: Entry): string | undefined {
  return 'result' in entry ? entry.result.outcome : undefined;
}

/**
 * Whether the page may have closed in the middle of what is stored here. A Training left with the button
 * looks the same. An offer is only taken at the end of a run.
 */
export function mayBeAbandoned(data: unknown): boolean {
  const entry = trainingFormat.safeParse(data).data;
  return entry?.kind === 'placement' || (entry?.kind === 'training' && entry.result.outcome === 'left');
}
