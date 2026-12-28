import { describe, expect, it } from 'vitest';
import type { Question, SkillTag } from '../src/core/engine/question';
import { skillTags } from '../src/core/engine/questionList';
import { explain } from '../src/core/engine/shortcut';
import { findErrorType } from '../src/core/validators/errorType';
import { readMistake } from '../src/core/validators/readMistake';
import { sampleAny } from './samples';
import { piecesOf, textOf } from '../src/ui/training/mistakeHelpView';
import { asked, english, languages, number, portuguese, questionOf, valueOf, written } from './written';

const inPortuguese = (question: Question, typed: string) => {
  const message = readMistake(question, typed);
  return message && portuguese.message(message);
};

it.each<[SkillTag, string, string, string | null]>([
  ['mul_near_base_2d', '49 × 21', '1050', '1.050 é 50 × 21. Faltou tirar 21.'],
  ['add_carry_3d', '478 + 256', '678', '678 é 478 + 200. Faltou somar 56.'],
  ['mul_2d_1d', '40 × 7', '28', '28 é 4 × 7. Faltou multiplicar por 10.'],
  ['div_exact_3d_1d', '735 ÷ 5', '1470', '1.470 é 735 × 2. Faltou dividir por 10.'],
  ['mul_table_2_5', '4 × 7', '32', '32 é 4 × 8.'],
  ['mul_2d_1d', '34 × 6', '184', 'Parece que faltou o “vai um”.'],
  ['sub_borrow_2d', '72 − 38', '44', 'Parece que faltou o empréstimo.'],
  ['chain_3step', '6 × 5 − 13 + 71', '30', '30 é 6 × 5. Ainda faltam − 13 e + 71.'],
  ['chain_3step', '6 × 5 − 13 + 71', '17', '17 é 30 − 13. Faltou somar 71.'],
  // The hint shows 8 × 7 − 13.
  ['chain_3step', '8 × 7 − 19 + 6', '56', '56 é 8 × 7. Faltou tirar 13.'],
  ['chain_3step', '8 × 7 − 19 + 6', '37', 'Parece que o + 6 ficou de fora.'],
  ['chain_3step', '8 × 7 − 19 + 6', '62', 'Parece que o − 19 ficou de fora.'],
  ['chain_3step', '8 × 7 − 19 + 6', '31', 'Parece que um sinal foi trocado.'],
  ['add_no_carry_2d', '42 + 21', '36', 'Os algarismos estão certos, em outra ordem.'],
  ['add_no_carry_2d', '42 + 35', '78', 'Passou só 1.'],
  ['add_no_carry_2d', '42 + 35', '67', 'Deu 10 a menos. Confira as dezenas.'],
  ['add_no_carry_2d', '42 + 35', '87', 'Deu 10 a mais. Confira as dezenas.'],
  ['add_no_carry_2d', '42 + 35', '5', null],
])('of %s, %s = %s says %s', (skill, question, typed, said) => {
  expect(inPortuguese(questionOf(skill, question), typed)).toBe(said);
});

/** Answers near the right one and on the way to it, where most of the kinds of mistake are. */
function wrongAnswers(question: Question): number[] {
  const { value } = question.answerSpec;
  const { prompt } = question;
  const explanation = explain(question);
  const numbers = prompt.kind === 'operation' ? [prompt.left, prompt.right] : prompt.steps.map(({ right }) => right);
  const onTheWay = explanation.kind === 'shortcut' ? explanation.steps.map(({ result }) => result) : [];
  const around = [1, 10, 100, ...numbers, ...numbers.map((other) => 2 * other)].flatMap((gap) => [value - gap, value + gap]);
  const turned = Number([...String(value)].reverse().join(''));
  return [...new Set([...around, ...onTheWay, turned])].filter((typed) => typed >= 0 && typed !== value);
}

const guesses = new Set(['missed_carry', 'missed_borrow', 'missed_step', 'flipped_sign']);

describe.each(skillTags)('for the questions of %s', (skill) => {
  it('never says something untrue about the answer', () => {
    for (const question of sampleAny(skill).slice(0, 600)) {
      const { value } = question.answerSpec;
      for (const typed of wrongAnswers(question)) {
        const message = readMistake(question, String(typed));
        if (message === null) continue;
        for (const language of languages) {
          const said = language.message(message);
          const where = `${asked(question)}, typed ${typed}: ${said}`;
          expect(said, where).not.toMatch(/[{}]|undefined|NaN|mistake\./);

          const [, given, done] = said.match(new RegExp(`^(${number}) (?:é|is) (${written})\\.`)) ?? [];
          if (given !== undefined && done !== undefined) {
            expect(valueOf(given), where).toBe(typed);
            expect(valueOf(done), where).toBe(typed);
            const [, both] = said.match(new RegExp(`(?:Ainda faltam|Still to do:) ([+−] ${number} (?:e|and) [+−] ${number})\\.$`)) ?? [];
            if (both !== undefined) {
              expect(valueOf(`${typed} ${both.replace(/ (?:e|and) /, ' ')}`), where).toBe(value);
              continue;
            }
            const [, verb = '', missing = ''] =
              said.match(new RegExp(`(somar|tirar|multiplicar por|dividir por|do: add|take away|multiply by|divide by) (${number})\\.$`)) ?? [];
            const sign = { somar: '+', 'do: add': '+', tirar: '−', 'take away': '−', 'multiplicar por': '×', 'multiply by': '×', 'dividir por': '÷', 'divide by': '÷' }[verb];
            if (sign !== undefined) expect(valueOf(`${typed} ${sign} ${missing}`), where).toBe(value);
            else expect(message.key, where).toBe('mistake.neighborProduct');
            continue;
          }
          // The rest either measures the distance, compares the digits or says that it is a guess.
          if (/^Passou|a mais|too many/.test(said)) expect(typed - value, where).toBe(/10/.test(said) ? 10 : 1);
          else if (/^Faltou|a menos|short/.test(said)) expect(value - typed, where).toBe(/10/.test(said) ? 10 : 1);
          else if (/another order|outra ordem/.test(said)) expect([...String(typed)].sort(), where).toEqual([...String(value)].sort());
          else expect(said, where).toMatch(/^(Parece que|It looks like)/);
        }
        if (guesses.has(findErrorType(question, String(typed))) && !message.key.startsWith('mistake.halfway')) {
          expect(english.message(message)).toMatch(/^It looks like/);
        }
      }
    }
  });
});

it('names only numbers that are on the screen after a chain', () => {
  const numbersIn = (said: string) => said.match(new RegExp(number, 'g')) ?? [];
  for (const question of sampleAny('chain_3step')) {
    const explanation = explain(question);
    if (explanation.kind !== 'shortcut') throw new Error('A chain is no fact');
    const line = `${asked(question)} = ${textOf(piecesOf(english, explanation.rewritten))}`;
    for (const { result } of explanation.steps.slice(0, -1)) {
      const said = english.message(readMistake(question, String(result)) ?? { key: 'none', values: {} });
      const { prompt } = question;
      if (prompt.kind !== 'chain') continue;
      const product = prompt.first.left * prompt.first.right;
      // What is left to do, after what the typed number is.
      const missing = numbersIn(said.split('Still to do:')[1] ?? '');
      expect(missing, said).not.toEqual([]);
      for (const one of missing) expect([...numbersIn(line), String(product)], `${line}: ${said}`).toContain(one);
    }
  }
});
