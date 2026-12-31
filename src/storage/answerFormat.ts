import { z } from 'zod';
import { skillTags } from '../core/engine/questionList';
import { tools } from '../core/engine/tools';
import { inputSources } from '../core/telemetry/attempt';

// What a run of any kind has. Each kind adds its own in a file of its own.

/** The last one that `Date` can hold, whatever the clock of the device says. */
const lastDate = 8.64e15;

export const count = z.int().min(0);
export const positive = z.int().min(1);
export const skillTag = z.enum(skillTags);
/**
 * Clocks give fractions of a millisecond. The game measures them while the page is open, and none stays
 * open for a hundred years.
 */
export const duration = z.number().min(0).max(100 * 366 * 86_400_000);
/** Milliseconds since 1970, in UTC. */
export const instant = count.max(lastDate);
/** Days of the player's calendar, from `calendarDay`. */
export const day = count.max(lastDate / 86_400_000 + 1);
/**
 * Where a run comes among the others, only when `endedAt` does not say it because the clock went back:
 * docs/adr/0020. It can pass the last date.
 */
export const order = count.optional();

/**
 * What was on the screen when a run started, to compare runs later. Plain words, because the theme or
 * the tilt may no longer be in the game. Runs from before the shapes do not have it.
 */
export const look = z
  .strictObject({
    theme: z.string().min(1),
    /** Missing when the theme drew no bands. */
    tilt: z.string().min(1).optional(),
  })
  .optional();
export type Look = NonNullable<z.infer<typeof look>>;

const answered = {
  skillTag,
  latencyMs: duration,
  firstKeyMs: duration,
  typed: z.string(),
  inputSource: z.enum(inputSources),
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

export const question = z.strictObject({
  skillTag,
  prompt: z.discriminatedUnion('kind', [operation, chain]),
  answerSpec: z.strictObject({ kind: z.literal('exact_number'), value: positive }),
});

const hit = z.strictObject({ ...answered, isCorrect: z.literal(true), errorType: z.null() });
const miss = z.strictObject({ ...answered, isCorrect: z.literal(false), errorType });
export const attempt = z.discriminatedUnion('isCorrect', [hit, miss]);

/** Missing in a direct answer, and in every one from before the game had it. */
const kept = z.array(z.strictObject({ value: count, tool: z.enum(tools) })).min(1).readonly().optional();
/** As `TrainingAttempt`. */
export const trainingAttempt = z.discriminatedUnion('isCorrect', [hit.extend({ kept }), miss.extend({ kept })]);

/** Which rules and which questions a run had. */
export const origin = {
  scenario: z.strictObject({
    id: z.string().min(1),
    version: positive,
    fingerprint: z.string().regex(/^[0-9a-f]{16}$/),
  }),
  engineVersion: positive,
};

/** As `RunStats`. */
export const stats = {
  points: count,
  bonus: count,
  total: count,
  hits: count,
  mistakes: count,
  accuracy: z.number().min(0).max(1).nullable(),
  medianMs: count.nullable(),
  bestStreak: count,
};

interface Summed {
  result: { points: number; bonus: number; total: number; hits: number; mistakes: number };
  answers: readonly { attempt: { isCorrect: boolean } }[];
}

/** The record trusts these numbers, so a damaged or edited file must not bring others. */
export function checkSums({ value, issues }: z.core.ParsePayload<Summed>): void {
  const { result, answers } = value;
  const hits = answers.filter(({ attempt }) => attempt.isCorrect).length;
  const expected = { total: result.points + result.bonus, hits, mistakes: answers.length - hits };
  for (const [key, right] of Object.entries(expected)) {
    const input = result[key as keyof typeof expected];
    if (input !== right) issues.push({ code: 'custom', input, path: ['result', key] });
  }
}
