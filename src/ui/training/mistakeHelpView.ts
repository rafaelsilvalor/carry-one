import { describePrompt, type OperationPrompt, type Question } from '../../core/engine/question';
import type { Calculation, Solved, Step } from '../../core/engine/shortcut';
import type { MessageKey, Translator } from '../i18n/translator';
import type { Key } from '../run/Keypad';
import { answerCells } from '../run/runView';

/** A stretch of a written calculation. `isNew` is what the shortcut changed. */
export interface Piece {
  text: string;
  isNew: boolean;
}

const signs: Record<OperationPrompt['operator'], MessageKey> = {
  add: 'sign.add',
  subtract: 'sign.subtract',
  multiply: 'sign.multiply',
  divide: 'sign.divide',
};

/** The calculation in the language of the screen, with its spaces. */
export function piecesOf({ text, number }: Translator, calculation: Calculation): Piece[] {
  return calculation.map((term, i) => {
    const space = i === 0 || calculation[i - 1]?.kind === 'open' || term.kind === 'close' ? '' : ' ';
    const written =
      term.kind === 'number'
        ? number(term.value)
        : term.kind === 'operator'
          ? text(signs[term.operator])
          : term.kind === 'open'
            ? '('
            : ')';
    return { text: space + written, isNew: term.isNew };
  });
}

/** 50 × 21 = 1,050 */
export function solvedPieces(translator: Translator, { calculation, result }: Solved): Piece[] {
  return [...piecesOf(translator, calculation), { text: ` = ${translator.number(result)}`, isNew: false }];
}

/** 49 × 21 = 50 × 21 − 21 */
export function rewrittenPieces(translator: Translator, question: Question, rewritten: Calculation): Piece[] {
  const asked = translator.message(describePrompt(question.prompt));
  return [{ text: `${asked} = `, isNew: false }, ...piecesOf(translator, rewritten)];
}

export const textOf = (pieces: readonly Piece[]) => pieces.map(({ text }) => text).join('');

/** A sign never ends a line without its number. */
export function together(text: string): string {
  return text.replace(/([+−]) (?=\d)/g, '$1\u00a0').replace(/ ([×÷=]) /g, '\u00a0$1\u00a0');
}

/** The steps so far. `given` is `null` in a step that the person asked to see. */
export interface StepsView {
  steps: readonly Step[];
  done: readonly { given: string | null; isRight: boolean }[];
  typed: string;
}

export const isOver = ({ steps, done }: StepsView) => done.length === steps.length;

export type StepsEvent = { press: Key } | { write: string } | 'seeAnswer';

/** A wrong step shows its right value and goes on: it is help, and not another question. */
export function updateSteps(view: StepsView, event: StepsEvent): StepsView {
  const { steps, done, typed } = view;
  const current = steps[done.length];
  if (current === undefined) return view;
  if (event === 'seeAnswer') {
    return { steps, typed: '', done: steps.map((_, i) => done[i] ?? { given: null, isRight: false }) };
  }
  if ('write' in event) return { ...view, typed: event.write };
  switch (event.press) {
    case 'erase':
      return { ...view, typed: typed.slice(0, -1) };
    case 'confirm':
      if (typed === '') return view;
      return { steps, typed: '', done: [...done, { given: typed, isRight: Number(typed) === current.result }] };
    default:
      return typed.length < answerCells ? { ...view, typed: typed + event.press } : view;
  }
}

/** What a screen reader hears when a step comes: how the last one went, and then this one or the answer. */
export function saidOfSteps(translator: Translator, { steps, done }: StepsView): string {
  const { text } = translator;
  const last = done.at(-1);
  const before = steps[done.length - 1];
  const current = steps[done.length];
  const how =
    last === undefined || before === undefined || last.given === null
      ? []
      : [last.isRight ? text('help.saidRight') : `${textOf(solvedPieces(translator, before))}.`];
  const next =
    current === undefined
      ? text('help.saidEnd', { answer: before?.result ?? 0 })
      : `${text('help.saidStep', { step: done.length + 1, steps: steps.length })} ${textOf(piecesOf(translator, current.calculation))}`;
  return [...how, next].join(' ');
}

/** For CSS: how many characters the longest line has. */
export const longest = (lines: readonly string[]) => Math.max(...lines.map((line) => line.length));
