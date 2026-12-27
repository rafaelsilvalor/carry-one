import type { Question } from '../engine/question';
import type { ErrorType } from '../telemetry/attempt';

interface Mistake {
  question: Question;
  typed: number;
}

/**
 * The first that fits wins, so the order is the priority (docs/adr/0007): what explains the
 * calculation comes before what only measures the distance.
 */
const recognizers: [ErrorType, (mistake: Mistake) => boolean][] = [
  ['missed_carry', ({ question: { prompt }, typed }) =>
    prompt.kind === 'operation' && prompt.operator === 'add' && sumsWithCarries(prompt.left, prompt.right).includes(typed)],
  ['missed_borrow', ({ question: { prompt }, typed }) =>
    prompt.kind === 'operation' && prompt.operator === 'subtract' && differencesWithBorrows(prompt.left, prompt.right).includes(typed)],
  ['swapped_digits', ({ question, typed }) => swaps(question.answerSpec.value).includes(String(typed))],
  ['off_by_one', ({ question, typed }) => Math.abs(typed - question.answerSpec.value) === 1],
  ['off_by_ten', ({ question, typed }) => Math.abs(typed - question.answerSpec.value) === 10],
];

/** Why a wrong answer is wrong. Only for answers that `checkAnswer` calls wrong. */
export function findErrorType(question: Question, typed: string): ErrorType {
  const digits = typed.trim();
  if (!/^\d+$/.test(digits)) return 'unknown';
  const mistake = { question, typed: Number(digits) };
  return recognizers.find(([, fits]) => fits(mistake))?.[0] ?? 'unknown';
}

/** Every total of a sum when each carry may be taken or forgotten. The right one is among them. */
function sumsWithCarries(left: number, right: number, carried = 0): number[] {
  if (left === 0 && right === 0) return [carried];
  const column = (left % 10) + (right % 10) + carried;
  const next = (carry: number) =>
    sumsWithCarries(Math.floor(left / 10), Math.floor(right / 10), carry).map((rest) => rest * 10 + (column % 10));
  return column < 10 ? next(0) : [...next(1), ...next(0)];
}

/**
 * Every result of a subtraction when each borrow may be paid by the next column, left unpaid
 * (72 - 38 = 44) or avoided by turning the column around (72 - 38 = 46). The right one is among them.
 */
function differencesWithBorrows(left: number, right: number, borrowed = 0): number[] {
  if (left === 0 && right === 0) return [0];
  const top = (left % 10) - borrowed;
  const column = top - (right % 10);
  const next = (digit: number, borrow: number) =>
    differencesWithBorrows(Math.floor(left / 10), Math.floor(right / 10), borrow).map((rest) => rest * 10 + digit);
  if (column >= 0) return next(column, 0);
  // A zero that already lent has no digit left to turn around.
  return [...next(column + 10, 1), ...next(column + 10, 0), ...(top >= 0 ? next(-column, 0) : [])];
}

/** The number with two of its digits swapped. "05" never matches a typed 5: a lost zero is not a swap. */
function swaps(value: number): string[] {
  const digits = [...String(value)];
  return digits
    .flatMap((a, i) => digits.map((b, j) => digits.map((digit, k) => (k === i ? b : k === j ? a : digit)).join('')));
}
