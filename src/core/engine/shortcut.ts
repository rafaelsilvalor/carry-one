import { describePrompt, type Message, type OperationPrompt, type Question } from './question';
import { slotsOf, type Tool } from './tools';

type Operator = OperationPrompt['operator'];

/** One piece of a written calculation. `isNew` is what the shortcut put in the place of the question. */
export type Term = { isNew: boolean } & (
  | { kind: 'number'; value: number }
  | { kind: 'operator'; operator: Operator }
  | { kind: 'open' | 'close' }
);

export type Calculation = readonly Term[];

export interface Solved {
  calculation: Calculation;
  result: number;
}

export interface Step extends Solved {
  /** An easier calculation to begin with: 5 × 21 for 50 × 21. */
  startWith?: Message;
}

export type Explanation =
  /** `rewritten` is the question in another way, with the same answer. The last step gives the answer. */
  | { kind: 'shortcut'; idea: Message; rewritten: Calculation; steps: readonly Step[] }
  /** Something to know by heart: `fact` is the question or its inverse, and `neighbors` has it in the middle, or nothing. */
  | { kind: 'fact'; idea: Message; fact: Solved; neighbors: readonly Solved[] };

/** The way to calculate that helps most with this very question (docs/game-rules.md). */
export function explain({ prompt, answerSpec, skillTag }: Question): Explanation {
  if (prompt.kind === 'chain') {
    const [first = 0, second = 0] = prompt.steps.map(({ operator, right }) => (operator === 'add' ? right : -right));
    return chain(prompt.first, first, second);
  }
  const { left, right } = prompt;
  switch (prompt.operator) {
    case 'add':
      return add(left, right);
    case 'subtract':
      return subtract(left, right);
    case 'multiply':
      return multiply(left, right);
    case 'divide':
      return skillTag === 'div_table' ? undoTable(left, right, answerSpec.value) : divide(left, right, answerSpec.value);
  }
}

/** The ones left out are known by heart, or have no tool in the game. */
const toolsOfIdeas: Partial<Record<string, Tool>> = {
  'shortcut.addPlaces': 'places',
  'shortcut.subtractPlaces': 'places',
  'shortcut.divideParts': 'places',
  'shortcut.addUnits': 'places',
  'shortcut.makeTen': 'places',
  'shortcut.subtractUnits': 'places',
  'shortcut.setAside': 'places',
  'shortcut.splitTen.add': 'places',
  'shortcut.nextTen.add': 'places',
  'shortcut.countUp': 'line',
  'shortcut.countUpStopping': 'line',
  'shortcut.addToTen': 'line',
  'shortcut.subtractToTen': 'line',
  'shortcut.inOrder': 'line',
  'shortcut.inOrderToRound': 'line',
  'shortcut.addRound': 'rounding',
  'shortcut.addNine': 'rounding',
  'shortcut.subtractRound': 'rounding',
  'shortcut.divideRound': 'rounding',
  'shortcut.splitTen.subtract': 'rounding',
  'shortcut.nextTen.subtract': 'rounding',
};

/** The tool to keep the numbers of this shortcut with, for this very question. */
export function toolFor({ prompt }: Question, { idea }: Explanation): Tool | undefined {
  const tool = toolsOfIdeas[idea.key];
  return tool !== undefined && slotsOf(tool, prompt) > 0 ? tool : undefined;
}

/* Writing */

type Part = number | Operator | '(' | ')' | Calculation;

function write(...parts: Part[]): Calculation {
  return parts.flatMap((part): Calculation => {
    if (typeof part === 'object') return part;
    if (typeof part === 'number') return [{ kind: 'number', value: part, isNew: false }];
    if (part === '(' || part === ')') return [{ kind: part === '(' ? 'open' : 'close', isNew: false }];
    return [{ kind: 'operator', operator: part, isNew: false }];
  });
}

const fresh = (...parts: Part[]): Calculation => write(...parts).map((term) => ({ ...term, isNew: true }));

function joined(parts: readonly Calculation[], operator: Operator): Calculation {
  return parts.flatMap((part, i) => (i === 0 ? part : write(operator, part)));
}

const solved = (result: number, ...parts: Part[]): Solved => ({ calculation: write(...parts), result });
const say = (key: string, values: Message['values'] = {}): Message => ({ key: `shortcut.${key}`, values });
const said = (left: number, operator: Operator, right: number): Message =>
  describePrompt({ kind: 'operation', operator, left, right });

/** − 13, as a chain writes it. */
export const signed = (operator: Operator, value: number): Message => say(`signed.${operator}`, { value });

function shortcut(idea: Message, rewritten: Calculation, ...steps: Step[]): Explanation {
  return { kind: 'shortcut', idea, rewritten, steps };
}

function fact(idea: Message, known: Solved, neighbors: readonly Solved[] = []): Explanation {
  return { kind: 'fact', idea, fact: known, neighbors };
}

/* Numbers */

const unitsOf = (value: number) => value % 10;
const digitsOf = (value: number) => String(value).length;
/** 478 gives 400, 70 and 8. Zeros are left out. */
const partsOf = (value: number) =>
  [...String(value)].map((digit, i, all) => Number(digit) * 10 ** (all.length - 1 - i)).filter((part) => part > 0);

/* Sum */

function add(left: number, right: number): Explanation {
  const big = Math.max(left, right);
  const small = Math.min(left, right);
  const sum = big + small;
  if (big < 10 && sum <= 10) {
    const known = (other: number) => solved(big + other, big, 'add', other);
    const neighbors = [small - 1, small, small + 1].filter((other) => other > 0).map(known);
    return fact(say(sum === 10 ? 'pairOfTen' : 'smallSum'), known(small), neighbors);
  }
  if (big % 10 ** digitsOf(small) === 0) {
    return fact(say(small < 10 ? 'fillZero' : 'fillZeros', { small, big }), solved(sum, left, 'add', right));
  }
  if (small < 10) return addDigit(big, small);

  const near = nearRound(left, right);
  if (near) {
    const { number, rest, gap } = near;
    const round = number + gap;
    return shortcut(
      say('addRound', { number, round, gap }),
      write(rest, 'add', fresh(round, 'subtract', gap)),
      solved(sum + gap, rest, 'add', round),
      solved(sum, sum + gap, 'subtract', gap),
    );
  }
  const [base, added] = partsOf(left).length < partsOf(right).length ? [right, left] : [left, right];
  return byPlaces(base, added, 'add');
}

/** The number of a sum that is almost a hundred, or almost a ten when the units carry. */
function nearRound(left: number, right: number): { number: number; rest: number; gap: number } | undefined {
  const carries = unitsOf(left) + unitsOf(right) >= 10;
  const pairs = [
    { number: right, rest: left },
    { number: left, rest: right },
  ];
  const closest = (options: { number: number; rest: number; gap: number }[]) => options.sort((a, b) => a.gap - b.gap)[0];
  return (
    closest(
      pairs
        .map((pair) => ({ ...pair, gap: (100 - (pair.number % 100)) % 100 }))
        .filter(({ rest, gap }) => gap >= 1 && gap <= 5 && rest % 100 >= gap),
    ) ??
    // Only a number of two digits: 478 + 260 would still be long.
    closest(
      pairs
        .map((pair) => ({ ...pair, gap: 10 - unitsOf(pair.number) }))
        .filter(({ number, gap }) => carries && number < 100 && gap <= 3),
    )
  );
}

function addDigit(big: number, digit: number): Explanation {
  const units = unitsOf(big);
  const tens = big - units;
  const sum = big + digit;
  if (units + digit <= 10) {
    return shortcut(
      say(units + digit === 10 ? 'makeTen' : 'addUnits', { calculation: said(units, 'add', digit), tens }),
      write(tens, 'add', fresh(units, 'add', digit)),
      solved(units + digit, units, 'add', digit),
      solved(sum, tens, 'add', units + digit),
    );
  }
  if (digit === 9 && tens > 0) {
    return shortcut(
      say('addNine'),
      write(big, 'add', fresh(10, 'subtract', 1)),
      solved(big + 10, big, 'add', 10),
      solved(sum, big + 10, 'subtract', 1),
    );
  }
  const need = 10 - units;
  const ten = big + need;
  const rest = digit - need;
  return shortcut(
    say('addToTen', { digit, need, rest, big, ten }),
    write(big, 'add', fresh(need), 'add', fresh(rest)),
    solved(ten, big, 'add', need),
    solved(sum, ten, 'add', rest),
  );
}

/** 478 + 256 as 478 + 200 + 50 + 6. */
function byPlaces(base: number, changed: number, operator: 'add' | 'subtract'): Explanation {
  const parts = partsOf(changed);
  if (parts.length === 1) return onePlace(base, changed, operator);
  let total = base;
  const steps = parts.map((part) => {
    const before = total;
    total += operator === 'add' ? part : -part;
    return solved(total, before, operator, part);
  });
  return shortcut(
    say(operator === 'add' ? 'addPlaces' : 'subtractPlaces', { number: changed, parts: sumOf(parts) }),
    write(base, ...parts.map((part) => fresh(operator, part))),
    ...steps,
  );
}

/** 400 + 70 + 8, as a message. */
function sumOf([first = 0, ...others]: readonly number[]): Message {
  const [second = 0, ...rest] = others;
  return rest.reduce<Message>(
    (left, right) => ({ key: 'prompt.add', values: { left, right } }),
    said(first, 'add', second),
  );
}

/** 42 + 30 and 78 − 30: what is under that place waits. */
function onePlace(base: number, part: number, operator: 'add' | 'subtract'): Explanation {
  const place = 10 ** (digitsOf(part) - 1);
  const rest = base % place;
  const high = base - rest;
  const result = operator === 'add' ? base + part : base - part;
  if (rest === 0) return keepZeros(place, base / place, operator, part / place, result / place);
  if (result === rest) return fact(say('leavesRest', { part, rest }), solved(result, base, operator, part));
  return shortcut(
    say('setAside', { calculation: said(high, operator, part), rest }),
    write(fresh(high, operator, part), 'add', rest),
    solved(result - rest, high, operator, part),
    solved(result, result - rest, 'add', rest),
  );
}

/** 40 × 27 as 4 × 27 × 10, and 420 ÷ 6 as 42 ÷ 6 × 10. */
function keepZeros(zeros: number, left: number, operator: Operator, right: number, result: number): Explanation {
  const small = fresh(left, operator, right);
  const isSum = operator === 'add' || operator === 'subtract';
  return shortcut(
    say(zeros === 10 ? 'keepZero' : 'keepZeros', { calculation: said(left, operator, right) }),
    write(...(isSum ? [write('('), small, write(')')] : [small]), 'multiply', fresh(zeros)),
    solved(result, left, operator, right),
    solved(result * zeros, result, 'multiply', zeros),
  );
}

/* Subtraction */

function subtract(from: number, taken: number): Explanation {
  const result = from - taken;
  const inverse = solved(from, taken, 'add', result);
  if (from <= 10) return fact(say('thinkOfSum', { from: taken, to: from }), inverse);
  if (taken < 10) return subtractDigit(from, taken);

  const borrows = unitsOf(from) < unitsOf(taken);
  const nextTen = Math.ceil(taken / 10) * 10;
  const nextHundred = Math.ceil(taken / 100) * 100;
  // 300 − 290: the tens borrow, even though the units do not.
  if (!borrows && nextHundred === from && result <= 20) return fact(say('countUp', { from: taken, to: from }), inverse);
  if (borrows && result <= 20) {
    if (nextTen === from) return fact(say('countUp', { from: taken, to: from }), inverse);
    const up = nextTen - taken;
    const rest = from - nextTen;
    return shortcut(
      say('countUpStopping', { from: taken, to: from, stop: nextTen }),
      write('(', fresh(nextTen), 'subtract', taken, ')', 'add', '(', from, 'subtract', fresh(nextTen), ')'),
      solved(up, nextTen, 'subtract', taken),
      solved(rest, from, 'subtract', nextTen),
      solved(result, up, 'add', rest),
    );
  }
  const gap = nextHundred - taken;
  if (gap >= 1 && gap <= 20 && from % 100 < taken % 100 && from > nextHundred) return takeRound(from, taken, nextHundred);
  if (from % 100 === 0 && unitsOf(taken) !== 0) {
    return shortcut(
      say('oneFromBoth'),
      fresh(from - 1, 'subtract', taken - 1),
      solved(result, from - 1, 'subtract', taken - 1),
    );
  }
  if (borrows && taken < 100 && unitsOf(taken) >= 7) return takeRound(from, taken, nextTen);
  return byPlaces(from, taken, 'subtract');
}

/** 523 − 187 as 523 − 200 + 13. */
function takeRound(from: number, number: number, round: number): Explanation {
  const gap = round - number;
  return shortcut(
    say('subtractRound', { number, round, gap }),
    write(from, 'subtract', fresh(round, 'add', gap)),
    solved(from - round, from, 'subtract', round),
    solved(from - number, from - round, 'add', gap),
  );
}

function subtractDigit(from: number, digit: number): Explanation {
  const units = unitsOf(from);
  const tens = from - units;
  const result = from - digit;
  if (units === digit) return fact(say('sameUnits', { digit }), solved(result, from, 'subtract', digit));
  if (units === 0) {
    const lower = from - 10;
    return shortcut(
      say('openTen', { from, lower, digit }),
      write(lower, 'add', fresh(10, 'subtract', digit)),
      solved(10 - digit, 10, 'subtract', digit),
      solved(result, lower, 'add', 10 - digit),
    );
  }
  if (units > digit) {
    return shortcut(
      say('subtractUnits', { calculation: said(units, 'subtract', digit), tens }),
      write(tens, 'add', fresh(units, 'subtract', digit)),
      solved(units - digit, units, 'subtract', digit),
      solved(result, tens, 'add', units - digit),
    );
  }
  // 503 − 10 would cross the hundred, and 503 − 3 does not.
  if (digit === 9 && (from < 100 || tens % 100 !== 0)) return takeRound(from, digit, 10);
  const rest = digit - units;
  return shortcut(
    say('subtractToTen', { digit, units, rest, tens }),
    write(from, fresh('subtract', units), fresh('subtract', rest)),
    solved(tens, from, 'subtract', units),
    solved(result, tens, 'subtract', rest),
  );
}

/* Product */

function multiply(left: number, right: number): Explanation {
  const answer = left * right;
  const small = Math.min(left, right);
  const large = Math.max(left, right);
  if (left === 10 || right === 10) {
    return fact(say('timesTen', { number: answer / 10, answer }), solved(answer, left, 'multiply', right));
  }
  if (large < 10) return small <= 5 ? tableRow(left, right) : tableAnchor(left, right);

  const options = [left, right].filter((number) => number >= 10).map((number) => {
    const units = unitsOf(number);
    const isAbove = units <= 6;
    const distance = isAbove ? units : 10 - units;
    return { number, other: answer / number, distance, round: isAbove ? number - units : number + distance, isAbove };
  });
  const next = options.filter(({ distance }) => distance === 1);
  if (next.length === 0 && options.some(({ distance }) => distance === 0)) {
    const strip = (number: number) => (number % 10 === 0 ? number / 10 : number);
    const [l, r] = [strip(left), strip(right)];
    return keepZeros(answer / (l * r), l, 'multiply', r, l * r);
  }
  if (small === 5 && large % 2 === 0) {
    return shortcut(
      say('timesFive', { number: large }),
      fresh(large, 'divide', 2, 'multiply', 10),
      solved(large / 2, large, 'divide', 2),
      solved(answer, large / 2, 'multiply', 10),
    );
  }
  const [chosen] = (next.length > 0 ? next : options.filter(({ distance }) => distance > 0)).sort(
    (a, b) =>
      a.distance - b.distance ||
      (a.distance === 1 ? 0 : Number(b.isAbove) - Number(a.isAbove)) ||
      a.other - b.other,
  );
  if (!chosen) throw new Error(`No way to explain ${left} × ${right}`);
  return takeApart({ ...chosen, isFirst: chosen.number === left });
}

/** `number` is `round` plus or minus `distance`. It keeps its side of the sign. */
interface Apart {
  number: number;
  other: number;
  round: number;
  distance: number;
  isAbove: boolean;
  isFirst: boolean;
}

/** 49 × 21 as 50 × 21 − 21. */
function takeApart({ number, other, round, distance, isAbove, isFirst }: Apart, idea?: string): Explanation {
  const sides = <Side>(side: Side, rest: Side): [Side, Side] => (isFirst ? [side, rest] : [rest, side]);
  const times = (value: number): [number, Operator, number] => {
    const [l, r] = sides(value, other);
    return [l, 'multiply', r];
  };
  const operator = isAbove ? 'add' : 'subtract';
  const extra = distance * other;
  const extraParts: Part[] = distance === 1 ? [other] : times(distance);
  const [l, r] = sides(fresh(round), write(other));
  const base: Step = solved(round * other, ...times(round));
  // 70 × 37 comes from 7 × 37.
  if (round > 10 && round < 100 && other > 10 && unitsOf(other) !== 0) base.startWith = said(...times(round / 10));
  const key = idea ?? (distance === 1 ? 'nextTen' : 'splitTen');
  return shortcut(
    say(`${key}.${operator}`, {
      number,
      round,
      distance,
      ...(idea === undefined ? { other } : { calculation: said(...times(round)) }),
    }),
    write(l, 'multiply', r, fresh(operator, ...extraParts)),
    base,
    ...(distance === 1 ? [] : [solved(extra, ...extraParts)]),
    solved(number * other, round * other, operator, extra),
  );
}

/** The question between its neighbors in the table of the smaller number. */
function tableRow(left: number, right: number): Explanation {
  const number = Math.min(left, right);
  const at = (step: number) => {
    const [l, r] = right >= left ? [left, right + step] : [left + step, right];
    return solved(l * r, l, 'multiply', r);
  };
  return fact(say('table', { number }), at(0), [at(-1), at(0), at(1)]);
}

/** From 6 to 9, the product by 5 or by 10 that everyone knows. */
function tableAnchor(left: number, right: number): Explanation {
  const number = [9, 6, 7, 8].find((digit) => left === digit || right === digit) ?? left;
  const round = number === 9 || number === 8 ? 10 : 5;
  return takeApart(
    {
      number,
      other: number === left ? right : left,
      round,
      distance: Math.abs(number - round),
      isAbove: number > round,
      isFirst: number === left,
    },
    'anchor',
  );
}

/* Division */

function undoTable(number: number, divisor: number, answer: number): Explanation {
  const at = (other: number) => solved(divisor * other, divisor, 'multiply', other);
  const neighbors = [answer - 1, answer, answer + 1].filter((other) => other > 1).map(at);
  return fact(say('undoTable', { divisor, number }), at(answer), neighbors);
}

function divide(number: number, divisor: number, answer: number): Explanation {
  const parts = partsOf(answer);
  if (parts.length === 1) {
    const zeros = 10 ** (digitsOf(answer) - 1);
    return keepZeros(zeros, number / zeros, 'divide', divisor, answer / zeros);
  }
  const round = Math.ceil(answer / 10) * 10;
  const gap = round - answer;
  if (gap >= 1 && gap <= 2 && partsOf(round).length === 1) {
    const [above, extra] = [round * divisor, gap * divisor];
    return shortcut(
      say('divideRound', { number, above, extra, divisor }),
      write(fresh(above), 'divide', divisor, 'subtract', fresh(extra), 'divide', divisor),
      solved(round, above, 'divide', divisor),
      solved(gap, extra, 'divide', divisor),
      solved(answer, round, 'subtract', gap),
    );
  }
  if (divisor === 5 && number >= 100) {
    return shortcut(
      say('divideByFive'),
      fresh(number, 'multiply', 2, 'divide', 10),
      solved(number * 2, number, 'multiply', 2),
      solved(answer, number * 2, 'divide', 10),
    );
  }
  const pieces = parts.map((part) => part * divisor);
  return shortcut(
    say('divideParts', { number, parts: sumOf(pieces), divisor }),
    joined(pieces.map((piece) => write(fresh(piece), 'divide', divisor)), 'add'),
    ...pieces.map((piece) => solved(piece / divisor, piece, 'divide', divisor)),
    { calculation: joined(parts.map((part) => write(part)), 'add'), result: answer },
  );
}

/* Chain */

function chain({ left, right }: OperationPrompt, first: number, second: number): Explanation {
  const product = left * right;
  const start = solved(product, left, 'multiply', right);
  const change = (value: number): [Operator, number] => [value < 0 ? 'subtract' : 'add', Math.abs(value)];
  const net = first + second;
  const both = { first: signed(...change(first)), second: signed(...change(second)) };
  if (net === 0) return shortcut(say('cancel', both), start.calculation, start);

  const middle = product + first;
  // Otherwise joining them is as hard as going in order.
  const isWorthJoining =
    net % 10 === 0 ? middle % 10 !== 0 || first * second > 0 : first * second < 0 && middle % 10 !== 0 && Math.abs(net) <= 20;
  if (isWorthJoining) {
    return shortcut(
      say('join', { ...both, net: signed(...change(net)) }),
      write(start.calculation, fresh(...change(net))),
      start,
      solved(product + net, product, ...change(net)),
    );
  }
  const [operator, size] = change(first);
  return shortcut(
    middle % 10 === 0 ? say('inOrderToRound', { calculation: said(product, operator, size), middle }) : say('inOrder'),
    write(fresh(product), ...change(first), ...change(second)),
    start,
    solved(middle, product, operator, size),
    solved(middle + second, middle, ...change(second)),
  );
}
