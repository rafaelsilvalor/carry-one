import type { OperationPrompt, Prompt, Question } from '../engine/question';
import type { ErrorType } from '../telemetry/attempt';

interface Mistake {
  question: Question;
  typed: number;
}

/**
 * The first that fits wins, so the order is the priority (docs/adr/0007 and 0017): what explains the
 * calculation comes before what only measures the distance.
 */
const recognizers: [ErrorType, (mistake: Mistake) => boolean][] = [
  ['missed_carry', ({ question: { prompt }, typed }) =>
    prompt.kind === 'operation' && resultsWithCarries(prompt).includes(typed)],
  ['missed_borrow', ({ question: { prompt }, typed }) =>
    prompt.kind === 'operation' && prompt.operator === 'subtract' && differencesWithBorrows(prompt.left, prompt.right).includes(typed)],
  ['neighbor_product', ({ question: { prompt, answerSpec }, typed }) =>
    prompt.kind === 'operation' && prompt.operator === 'multiply' &&
    [prompt.left, prompt.right].includes(Math.abs(typed - answerSpec.value))],
  // Taking a step back leaves the chain without it.
  ['missed_step', ({ question: { prompt, answerSpec }, typed }) => stepChanges(prompt).includes(answerSpec.value - typed)],
  ['flipped_sign', ({ question: { prompt }, typed }) => totalsWithFlippedSign(prompt).includes(typed)],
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

/** What each step of a chain adds to the total: -19 and 6 in 8 × 7 - 19 + 6. */
function stepChanges(prompt: Prompt): number[] {
  if (prompt.kind !== 'chain') return [];
  return prompt.steps.map(({ operator, right }) => (operator === 'add' ? right : -right));
}

/** Every total of a chain with one sign flipped, except where that would pass below zero: nobody goes on from there. */
function totalsWithFlippedSign(prompt: Prompt): number[] {
  if (prompt.kind !== 'chain') return [];
  const changes = stepChanges(prompt);
  return changes.flatMap((_, flipped) => {
    let total = prompt.first.left * prompt.first.right;
    for (const [index, change] of changes.entries()) {
      total += index === flipped ? -change : change;
      if (total < 0) return [];
    }
    return [total];
  });
}

function resultsWithCarries({ operator, left, right }: OperationPrompt): number[] {
  if (operator === 'add') return sumsWithCarries(left, right);
  if (operator !== 'multiply') return [];
  // Two numbers of two digits have more than one method, so a carry says little (docs/adr/0017).
  const [digit, number] = left < right ? [left, right] : [right, left];
  return digit < 10 ? productsWithCarries(number, digit) : [];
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
 * As above, for a number times one digit. The last product is written whole: in 34 × 6 only the 2 of
 * 24 can be forgotten.
 */
function productsWithCarries(number: number, digit: number, carried = 0): number[] {
  const column = (number % 10) * digit + carried;
  if (number < 10) return [column];
  const next = (carry: number) =>
    productsWithCarries(Math.floor(number / 10), digit, carry).map((rest) => rest * 10 + (column % 10));
  return column < 10 ? next(0) : [...next(Math.floor(column / 10)), ...next(0)];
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
