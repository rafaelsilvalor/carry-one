import { z } from 'zod';
import { skillTags } from '../core/engine/questionList';

// What a run of any kind has. Each kind adds its own in a file of its own.

export const count = z.int().min(0);
export const positive = z.int().min(1);
export const skillTag = z.enum(skillTags);
/** Clocks give fractions of a millisecond. */
export const duration = z.number().min(0);
/** Milliseconds since 1970, in UTC. */
export const instant = count.max(8.64e15);
/** Days of the player's calendar, from `calendarDay`. */
export const day = count;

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

export const question = z.strictObject({
  skillTag,
  prompt: z.discriminatedUnion('kind', [operation, chain]),
  answerSpec: z.strictObject({ kind: z.literal('exact_number'), value: positive }),
});

export const attempt = z.discriminatedUnion('isCorrect', [
  z.strictObject({ ...answered, isCorrect: z.literal(true), errorType: z.null() }),
  z.strictObject({ ...answered, isCorrect: z.literal(false), errorType }),
]);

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
