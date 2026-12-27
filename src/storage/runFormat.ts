import { z } from 'zod';
import { skillTags } from '../core/engine/questionList';

const count = z.int().min(0);
const positive = z.int().min(1);
const skillTag = z.enum(skillTags);
/** Clocks give fractions of a millisecond. */
const duration = z.number().min(0);
const lastDate = 8.64e15;

const answered = {
  skillTag,
  latencyMs: duration,
  firstKeyMs: duration,
  typed: z.string(),
  inputSource: z.enum(['physical_keyboard', 'on_screen_keypad']),
};
const errorType = z.enum([
  'missed_carry',
  'missed_borrow',
  'neighbor_product',
  'missed_step',
  'flipped_sign',
  'off_by_one',
  'off_by_ten',
  'swapped_digits',
  'unknown',
]);

const operation = z.strictObject({
  kind: z.literal('operation'),
  operator: z.enum(['add', 'subtract', 'multiply', 'divide']),
  left: count,
  right: count,
});
const chain = z.strictObject({
  kind: z.literal('chain'),
  first: operation,
  steps: z.array(z.strictObject({ operator: z.enum(['add', 'subtract']), right: count })).min(1),
});

const answer = z.strictObject({
  rung: positive,
  question: z.strictObject({
    skillTag,
    prompt: z.discriminatedUnion('kind', [operation, chain]),
    answerSpec: z.strictObject({ kind: z.literal('exact_number'), value: positive }),
  }),
  points: count,
  attempt: z.discriminatedUnion('isCorrect', [
    z.strictObject({ ...answered, isCorrect: z.literal(true), errorType: z.null() }),
    z.strictObject({ ...answered, isCorrect: z.literal(false), errorType }),
  ]),
});

const result = z.strictObject({
  scenario: z.strictObject({
    id: z.string().min(1),
    version: positive,
    fingerprint: z.string().regex(/^[0-9a-f]{16}$/),
  }),
  engineVersion: positive,
  seed: z.string(),
  outcome: z.enum(['top', 'mistakes', 'left']),
  countsForRecord: z.boolean(),
  points: count,
  bonus: count,
  total: count,
  hits: count,
  mistakes: count,
  accuracy: z.number().min(0).max(1).nullable(),
  medianMs: count.nullable(),
  bestStreak: count,
  rung: positive,
  weakPoint: skillTag.nullable(),
});

function countHits(answers: readonly z.infer<typeof answer>[]): number {
  return answers.filter(({ attempt }) => attempt.isCorrect).length;
}

const runFormat = z
  .strictObject({
    id: z.string().min(1),
    /** Milliseconds since 1970, in UTC. */
    endedAt: count.max(lastDate),
    result,
    answers: z.array(answer).readonly(),
  })
  // The record trusts these numbers, so a damaged or edited file must not bring others.
  .refine(({ result }) => result.total === result.points + result.bonus, { path: ['result', 'total'] })
  .refine(({ result, answers }) => result.hits === countHits(answers), { path: ['result', 'hits'] })
  .refine(({ result, answers }) => result.mistakes === answers.length - countHits(answers), {
    path: ['result', 'mistakes'],
  });

/**
 * Raise it when this format changes: files already exported keep the old number, and a game from
 * before the change says that the file is from another version. 2 has the areas after subtraction.
 */
const schema = 2;
/** The format of now reads all of these. */
const readable = [1, schema];
const fileFormat = z.strictObject({ schema: z.literal(readable), runs: z.array(runFormat) });

/** A finished run as it is stored and exported. */
export type StoredRun = z.infer<typeof runFormat>;

export interface ImportError {
  /** As in `runs[2].endedAt`. Empty when the problem is the whole file. */
  path: string;
  /** `other_schema` is a file from another version of the game. */
  reason: 'not_json' | 'other_schema' | 'invalid';
}

/** Throws when the run could not be exported and imported back. */
export function checkRun({ id, endedAt, result, answers }: StoredRun): StoredRun {
  return runFormat.parse({ id, endedAt, result, answers });
}

export function writeFile(runs: readonly StoredRun[]): string {
  return JSON.stringify({ schema, runs });
}

/** Null when there are so many errors that listing them overflows the stack. */
function checkFile(data: unknown) {
  try {
    return fileFormat.safeParse(data);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function readFile(text: string): StoredRun[] | { errors: ImportError[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { errors: [{ path: '', reason: 'not_json' }] };
  }
  const file = checkFile(data);
  if (file === null) return { errors: [{ path: '', reason: 'invalid' }] };
  if (file.success) return file.data.runs;
  const other = z.object({ schema: z.number() }).safeParse(data);
  if (other.success && !readable.includes(other.data.schema)) return { errors: [{ path: 'schema', reason: 'other_schema' }] };
  // One value can break two limits.
  const paths = new Set(file.error.issues.map((issue) => z.core.toDotPath(issue.path)));
  return { errors: [...paths].map((path) => ({ path, reason: 'invalid' })) };
}
