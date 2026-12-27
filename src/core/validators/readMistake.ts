import { describePrompt, type Message, type Question } from '../engine/question';
import { explain, type Term } from '../engine/shortcut';
import { findErrorType } from './errorType';

/**
 * What a wrong answer says about how it came. `null` when it says nothing sure enough. What the numbers
 * show is stated, and what is only likely is said as likely. Only for answers that `checkAnswer` calls wrong.
 */
export function readMistake(question: Question, typed: string): Message | null {
  return halfway(question, Number(typed)) ?? fromErrorType(question, typed);
}

const say = (key: string, values: Message['values'] = {}): Message => ({ key: `mistake.${key}`, values });

/** Stopped in the middle of the shortcut: 1050 in 49 × 21 is 50 × 21, before taking 21 away. */
function halfway(question: Question, typed: number): Message | null {
  const explanation = explain(question);
  if (explanation.kind !== 'shortcut') return null;
  const { steps } = explanation;
  const { value } = question.answerSpec;
  const at = steps.findIndex(({ result }) => result === typed);
  const next = steps.slice(at + 1).find(({ calculation: [first] }) => numberOf(first) === typed);
  const sign = next?.calculation[1];
  const done = at < 0 ? undefined : asMessage(steps[at]?.calculation ?? []);
  if (next === undefined || done === undefined || sign?.kind !== 'operator') return null;
  const isSum = sign.operator === 'add' || sign.operator === 'subtract';
  const missing = isSum ? Math.abs(value - typed) : numberOf(next.calculation[2]);
  if (missing === undefined) return null;
  const operator = isSum ? (value > typed ? 'add' : 'subtract') : sign.operator;
  return say(`halfway.${operator}`, { typed, done, missing });
}

const numberOf = (term: Term | undefined) => (term?.kind === 'number' ? term.value : undefined);

function asMessage([left, sign, right, ...rest]: readonly Term[]): Message | undefined {
  if (left?.kind !== 'number' || sign?.kind !== 'operator' || right?.kind !== 'number' || rest.length > 0) return undefined;
  return describePrompt({ kind: 'operation', operator: sign.operator, left: left.value, right: right.value });
}

function fromErrorType(question: Question, typed: string): Message | null {
  const { prompt, answerSpec } = question;
  const given = Number(typed);
  const off = given - answerSpec.value;
  const type = findErrorType(question, typed);
  switch (type) {
    case 'neighbor_product': {
      if (prompt.kind !== 'operation') return null;
      const { left, right } = prompt;
      const once = Math.sign(off);
      // One number was taken once more, or once less.
      const product = Math.abs(off) === right ? { left: left + once, right } : { left, right: right + once };
      return say('neighborProduct', { typed: given, product: describePrompt({ ...prompt, ...product }) });
    }
    case 'missed_step': {
      if (prompt.kind !== 'chain') return null;
      const step = prompt.steps.find(({ operator, right }) => (operator === 'add' ? right : -right) === -off);
      return step ? say(`missedStep.${step.operator}`, { value: step.right }) : null;
    }
    case 'off_by_one':
    case 'off_by_ten':
      return say(`${type === 'off_by_one' ? 'offByOne' : 'offByTen'}.${off > 0 ? 'over' : 'under'}`);
    case 'missed_carry':
      return say('missedCarry');
    case 'missed_borrow':
      return say('missedBorrow');
    case 'flipped_sign':
      return say('flippedSign');
    case 'swapped_digits':
      return say('swappedDigits');
    case 'unknown':
      return null;
  }
}
