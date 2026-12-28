import { describePrompt, type Message, type OperationPrompt, type Question } from '../engine/question';
import { explain, signed, type Term } from '../engine/shortcut';
import { findErrorType } from './errorType';

type Operator = OperationPrompt['operator'];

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
  const at = steps.findIndex(({ result }) => result === typed);
  const done = at < 0 ? undefined : asMessage(steps[at]?.calculation ?? []);
  if (done === undefined) return null;
  const next = steps.slice(at + 1);
  // What two signs add up to is not on the screen, unless the shortcut joined them, and then only one step is left.
  if (question.prompt.kind === 'chain' && next.length === 2) {
    const [first, second] = question.prompt.steps.map(({ operator, right }) => signed(operator, right));
    if (first && second) return say('halfway.both', { typed, done, first, second });
  }
  for (const { calculation } of next) {
    const [first, sign, second] = calculation;
    if (numberOf(first) !== typed || sign?.kind !== 'operator') continue;
    const missing = missingFrom(typed, question.answerSpec.value, sign.operator, numberOf(second));
    if (missing) return say(`halfway.${missing.operator}`, { typed, done, missing: missing.value });
  }
  return null;
}

/** What leads from the typed number to the answer. A later step can start with the same number by chance. */
function missingFrom(typed: number, answer: number, operator: Operator, by = 0): { operator: Operator; value: number } | null {
  switch (operator) {
    case 'add':
    case 'subtract':
      return { operator: answer > typed ? 'add' : 'subtract', value: Math.abs(answer - typed) };
    case 'multiply':
      return typed * by === answer ? { operator, value: by } : null;
    case 'divide':
      return answer * by === typed ? { operator, value: by } : null;
  }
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
