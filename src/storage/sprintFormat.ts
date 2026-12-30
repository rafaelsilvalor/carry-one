import { z } from 'zod';
import type { EndedSprint } from '../core/engine/sprint';
import { attempt, checkSums, count, day, instant, look, order, origin, question, skillTag, stats, type Look } from './answerFormat';

/** A finished Sprint. It is stored beside the Climbs, which have no `kind`. */
export const sprintFormat = z
  .strictObject({
    kind: z.literal('sprint'),
    id: z.string().min(1),
    endedAt: instant,
    order,
    /** When it started. */
    day,
    look,
    result: z.strictObject({
      ...origin,
      seed: z.string().min(1),
      outcome: z.enum(['time', 'left']),
      countsForRecord: z.boolean(),
      ...stats,
      weakPoint: skillTag.nullable(),
    }),
    answers: z.array(z.strictObject({ question, points: count, attempt })).readonly(),
  })
  .check(checkSums)
  .refine(({ result }) => result.countsForRecord === (result.outcome === 'time'), { path: ['result', 'countsForRecord'] });

export type StoredSprint = z.infer<typeof sprintFormat>;

/** `day`, from `calendarDay`, and `look` are the ones when the run started. */
export function sprintEntry(
  { result, answers }: Pick<EndedSprint, 'result' | 'answers'>,
  { id, endedAt, day, look }: { id: string; endedAt: number; day: number; look?: Look | undefined },
): StoredSprint {
  return { kind: 'sprint', id, endedAt, day, ...(look === undefined ? {} : { look }), result, answers };
}
