import { z } from 'zod';
import { attempt, checkSums, count, day, instant, look, order, origin, positive, question, skillTag, stats } from './answerFormat';

/** A finished Climb. */
export const runFormat = z
  .strictObject({
    id: z.string().min(1),
    endedAt: instant,
    order,
    /** When it started. Runs from before the Training do not have it. */
    day: day.optional(),
    look,
    result: z.strictObject({
      ...origin,
      seed: z.string(),
      outcome: z.enum(['top', 'mistakes', 'left']),
      countsForRecord: z.boolean(),
      ...stats,
      rung: positive,
      weakPoint: skillTag.nullable(),
    }),
    answers: z.array(z.strictObject({ rung: positive, question, points: count, attempt })).readonly(),
  })
  .check(checkSums);

/** A finished run as it is stored and exported. */
export type StoredRun = z.infer<typeof runFormat>;

/** Throws when the run could not be exported and imported back. */
export function checkRun({ id, endedAt, order, day, look, result, answers }: StoredRun): StoredRun {
  return runFormat.parse({
    id,
    endedAt,
    ...(order === undefined ? {} : { order }),
    ...(day === undefined ? {} : { day }),
    ...(look === undefined ? {} : { look }),
    result,
    answers,
  });
}
