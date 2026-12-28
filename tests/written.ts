import { describePrompt, type Message, type OperationPrompt, type Question, type SkillTag } from '../src/core/engine/question';
import { catalogs } from '../src/ui/i18n/catalogs';
import { createTranslator } from '../src/ui/i18n/translator';

export const english = createTranslator(catalogs, 'en');
export const portuguese = createTranslator(catalogs, 'pt-BR');
export const languages = [english, portuguese];

/** A number as the two languages write it: 1,050 or 1.050. */
export const number = String.raw`(?:\d{1,3}(?:[.,]\d{3})+|\d+)`;
export const written = String.raw`${number}(?: [+−×÷] ${number})*`;

/**
 * Reads a calculation back from what is on the screen and works it out with whole fractions. It shares
 * nothing with the code that wrote it.
 */
export function valueOf(text: string): number {
  const tokens = text.match(new RegExp(String.raw`${number}|\S`, 'g')) ?? [];
  let at = 0;
  type Fraction = [number, number];
  const atom = (): Fraction => {
    const token = tokens[at++] ?? 'the end';
    if (token === '(') {
      const inside = sum();
      if (tokens[at++] !== ')') throw new Error(`Open parenthesis in "${text}"`);
      return inside;
    }
    if (!/^\d/.test(token)) throw new Error(`"${token}" is not a number in "${text}"`);
    return [Number(token.replace(/[.,]/g, '')), 1];
  };
  const product = (): Fraction => {
    let [top, bottom] = atom();
    while (tokens[at] === '×' || tokens[at] === '÷') {
      const isTimes = tokens[at++] === '×';
      const [a, b] = atom();
      [top, bottom] = isTimes ? [top * a, bottom * b] : [top * b, bottom * a];
    }
    return [top, bottom];
  };
  const sum = (): Fraction => {
    let [top, bottom] = product();
    while (tokens[at] === '+' || tokens[at] === '−') {
      const sign = tokens[at++] === '+' ? 1 : -1;
      const [a, b] = product();
      [top, bottom] = [top * b + sign * a * bottom, bottom * b];
    }
    return [top, bottom];
  };
  const [top, bottom] = sum();
  if (at !== tokens.length) throw new Error(`Cannot read "${text}"`);
  if (top % bottom !== 0) throw new Error(`"${text}" is not a whole number`);
  return top / bottom;
}

const operators: Record<string, OperationPrompt['operator']> = { '+': 'add', '−': 'subtract', '×': 'multiply', '÷': 'divide' };

/** A question of a level from how it is written, as '8 × 7 − 19 + 6'. */
export function questionOf(skillTag: SkillTag, text: string): Question {
  const [left, sign = '', right, ...rest] = text.split(' ');
  const operator = operators[sign];
  if (operator === undefined) throw new Error(`Cannot read "${text}"`);
  const first: OperationPrompt = { kind: 'operation', operator, left: Number(left), right: Number(right) };
  const answerSpec = { kind: 'exact_number' as const, value: valueOf(text) };
  if (rest.length === 0) return { skillTag, prompt: first, answerSpec };
  const steps = [0, 2].map((i) => ({
    operator: rest[i] === '+' ? ('add' as const) : ('subtract' as const),
    right: Number(rest[i + 1]),
  }));
  return { skillTag, prompt: { kind: 'chain', first, steps }, answerSpec };
}

export const asked = ({ prompt }: Question) => english.message(describePrompt(prompt));

/** Every message inside a message, itself included. */
export function withInside(message: Message): Message[] {
  const inside = Object.values(message.values).filter((value) => typeof value === 'object');
  return [message, ...inside.flatMap(withInside)];
}
