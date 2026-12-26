import type { AnswerSpec } from '../engine/question';

export type AnswerCheck = 'correct' | 'wrong' | 'no_answer';

/**
 * `no_answer` means nothing was typed: it is neither a hit nor a mistake.
 * No default case on purpose: a new kind stops compiling until it is handled.
 */
export function checkAnswer(spec: AnswerSpec, typed: string): AnswerCheck {
  const answer = typed.trim();
  if (answer === '') return 'no_answer';

  switch (spec.kind) {
    case 'exact_number':
      // Compared as text because Number('1e2') would accept what is not a plain number.
      return withoutLeadingZeros(answer) === String(spec.value) ? 'correct' : 'wrong';
  }
}

function withoutLeadingZeros(digits: string): string {
  return digits.replace(/^0+(?=\d)/, '');
}
