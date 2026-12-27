import { z } from 'zod';
import { attempt, checkSums, count, day, duration, instant, origin, question, skillTag, stats } from './answerFormat';

const seed = z.string().min(1);
const targetTime = z.number().min(1);
const levels = z.array(skillTag).readonly();

const run = z
  .strictObject({
    kind: z.literal('training'),
    endedAt: instant,
    day,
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
      .array(z.strictObject({ part: z.enum(['weakPoint', 'recentMistakes', 'warmUp']), question, points: count, attempt }))
      .min(1)
      .readonly(),
  })
  .check(checkSums);

const placement = z.strictObject({
  kind: z.literal('placement'),
  endedAt: instant,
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

/** The same one on every device. Each run has a seed of its own. */
export function keyOf(entry: StoredTraining): string {
  switch (entry.kind) {
    case 'training':
      return `training:${entry.result.seed}`;
    case 'placement':
      return `placement:${entry.seed}`;
    case 'offer':
      return `offer:${entry.level}:${entry.seed}`;
  }
}
