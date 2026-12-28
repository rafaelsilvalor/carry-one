import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { skillTags } from '../src/core/engine/questionList';
import { explain } from '../src/core/engine/shortcut';
import { answerCells } from '../src/ui/run/runView';
import { piecesOf, textOf } from '../src/ui/training/mistakeHelpView';
import { catalogs } from '../src/ui/i18n/catalogs';
import { sampleAny } from './samples';
import { asked, english, languages, number, portuguese, questionOf, valueOf, withInside, written } from './written';

/** What each level shows, as the maintainer approved it: the question, and what comes after the first equals sign. */
const approved: [SkillTag, string, string, idea: string][] = [
  ['add_1d', '3 + 5', '5 + 3', 'smallSum'],
  ['add_1d', '6 + 4', '6 + 4', 'pairOfTen'],
  ['add_1d', '6 + 9', '9 + 1 + 5', 'addToTen'],
  ['add_2d_1d', '42 + 5', '40 + 2 + 5', 'addUnits'],
  ['add_2d_1d', '9 + 31', '30 + 1 + 9', 'makeTen'],
  ['add_2d_1d', '47 + 8', '47 + 3 + 5', 'addToTen'],
  ['add_2d_1d', '47 + 9', '47 + 10 − 1', 'addNine'],
  ['add_2d_1d', '40 + 7', '40 + 7', 'fillZero'],
  ['add_no_carry_2d', '42 + 35', '42 + 30 + 5', 'addPlaces'],
  ['add_no_carry_2d', '42 + 30', '40 + 30 + 2', 'setAside'],
  ['add_no_carry_2d', '40 + 30', '(4 + 3) × 10', 'keepZero'],
  ['add_carry_2d', '47 + 38', '47 + 40 − 2', 'addRound'],
  ['add_3d_1d', '478 + 6', '478 + 2 + 4', 'addToTen'],
  ['add_3d_2d', '478 + 56', '478 + 50 + 6', 'addPlaces'],
  ['add_3d_2d', '300 + 45', '300 + 45', 'fillZeros'],
  ['add_no_carry_3d', '421 + 356', '421 + 300 + 50 + 6', 'addPlaces'],
  ['add_carry_3d', '478 + 256', '478 + 200 + 50 + 6', 'addPlaces'],
  ['add_carry_3d', '478 + 297', '478 + 300 − 3', 'addRound'],
  ['sub_1d', '10 − 8', '8 + 2', 'thinkOfSum'],
  ['sub_1d', '12 − 7', '12 − 2 − 5', 'subtractToTen'],
  ['sub_2d_1d', '58 − 3', '50 + 8 − 3', 'subtractUnits'],
  ['sub_2d_1d', '50 − 7', '40 + 10 − 7', 'openTen'],
  ['sub_2d_1d', '52 − 9', '52 − 10 + 1', 'subtractRound'],
  ['sub_2d_1d', '57 − 7', '57 − 7', 'sameUnits'],
  ['sub_3d_1d', '523 − 7', '523 − 3 − 4', 'subtractToTen'],
  ['sub_no_borrow_2d', '78 − 35', '78 − 30 − 5', 'subtractPlaces'],
  ['sub_borrow_2d', '72 − 38', '72 − 40 + 2', 'subtractRound'],
  ['sub_borrow_2d', '71 − 65', '(70 − 65) + (71 − 70)', 'countUpStopping'],
  ['sub_borrow_2d', '70 − 65', '65 + 5', 'countUp'],
  ['sub_borrow_round', '300 − 290', '290 + 10', 'countUp'],
  ['sub_borrow_round', '300 − 280', '280 + 20', 'countUp'],
  ['sub_borrow_round', '300 − 270', '300 − 200 − 70', 'subtractPlaces'],
  // The last one that is close enough to count, and the first one that is not.
  ['sub_borrow_2d', '72 − 53', '(60 − 53) + (72 − 60)', 'countUpStopping'],
  ['sub_borrow_2d', '80 − 59', '80 − 60 + 1', 'subtractRound'],
  ['sub_3d_2d', '523 − 87', '523 − 100 + 13', 'subtractRound'],
  ['sub_no_borrow_3d', '785 − 342', '785 − 300 − 40 − 2', 'subtractPlaces'],
  ['sub_borrow_round', '300 − 148', '299 − 147', 'oneFromBoth'],
  ['sub_borrow_3d', '523 − 187', '523 − 200 + 13', 'subtractRound'],
  ['mul_table_2_5', '4 × 7', '4 × 7', 'table'],
  ['mul_table_6_9', '7 × 8', '5 × 8 + 2 × 8', 'anchor.add'],
  ['mul_table_6_9', '8 × 9', '8 × 10 − 8', 'anchor.subtract'],
  ['mul_table_10_12', '12 × 7', '10 × 7 + 2 × 7', 'splitTen.add'],
  ['mul_table_10_12', '3 × 10', '3 × 10', 'timesTen'],
  ['mul_2d_1d', '34 × 6', '30 × 6 + 4 × 6', 'splitTen.add'],
  ['mul_2d_1d', '36 × 7', '30 × 7 + 6 × 7', 'splitTen.add'],
  ['mul_2d_1d', '37 × 7', '40 × 7 − 3 × 7', 'splitTen.subtract'],
  ['mul_2d_1d', '34 × 5', '34 ÷ 2 × 10', 'timesFive'],
  ['mul_2d_1d', '40 × 7', '4 × 7 × 10', 'keepZero'],
  ['mul_near_base_2d', '49 × 21', '50 × 21 − 21', 'nextTen.subtract'],
  ['mul_near_base_2d', '71 × 37', '70 × 37 + 37', 'nextTen.add'],
  ['mul_2d_2d', '48 × 27', '50 × 27 − 2 × 27', 'splitTen.subtract'],
  ['mul_2d_2d', '40 × 30', '4 × 3 × 100', 'keepZeros'],
  ['div_table', '56 ÷ 8', '8 × 7', 'undoTable'],
  ['div_exact_2d_1d', '84 ÷ 6', '60 ÷ 6 + 24 ÷ 6', 'divideParts'],
  ['div_exact_3d_1d', '735 ÷ 5', '735 × 2 ÷ 10', 'divideByFive'],
  ['div_exact_3d_1d', '735 ÷ 3', '600 ÷ 3 + 120 ÷ 3 + 15 ÷ 3', 'divideParts'],
  ['div_exact_3d_1d', '354 ÷ 6', '360 ÷ 6 − 6 ÷ 6', 'divideRound'],
  ['div_exact_3d_1d', '420 ÷ 6', '42 ÷ 6 × 10', 'keepZero'],
  ['chain_3step', '8 × 7 − 19 + 6', '8 × 7 − 13', 'join'],
  ['chain_3step', '8 × 7 − 6 + 30', '56 − 6 + 30', 'inOrderToRound'],
  ['chain_3step', '8 × 7 + 12 − 57', '56 + 12 − 57', 'inOrder'],
  ['chain_3step', '8 × 7 + 5 − 5', '8 × 7', 'cancel'],
];

/** What each idea tells the person to do, word for word: a true equality can come with the wrong advice. */
const advice: [SkillTag, string, inPortuguese: string, inEnglish: string][] = [
  ['add_1d', '3 + 5', 'Soma pequena: vale saber de cor.', 'A small sum: worth knowing by heart.'],
  ['add_1d', '6 + 4', 'Par que soma 10: vale saber de cor.', 'A pair that makes 10: worth knowing by heart.'],
  ['add_1d', '6 + 9', '6 é 1 + 5. O 1 leva 9 até 10.', '6 is 1 + 5. The 1 takes 9 to 10.'],
  ['add_2d_1d', '42 + 5', 'Some só as unidades: 2 + 5. O 40 fica como está.', 'Add only the ones: 2 + 5. The 40 stays as it is.'],
  ['add_2d_1d', '9 + 31', '1 + 9 completa a dezena: 30 + 10.', '1 + 9 makes a ten: 30 + 10.'],
  ['add_2d_1d', '47 + 9', '9 é 10 − 1. Some 10 e tire 1.', '9 is 10 − 1. Add 10 and take away 1.'],
  ['add_2d_1d', '40 + 7', 'O 7 entra no lugar do último zero de 40.', 'The 7 takes the place of the last zero of 40.'],
  ['add_no_carry_2d', '42 + 35', '35 é 30 + 5. Some uma parte de cada vez, da maior para a menor.', '35 is 30 + 5. Add one part at a time, the largest first.'],
  ['add_no_carry_2d', '42 + 30', 'Deixe o 2 de lado. Faça 40 + 30 e some 2 no fim.', 'Set the 2 aside. Do 40 + 30, and add 2 at the end.'],
  ['add_no_carry_2d', '40 + 30', 'Guarde o zero, faça 4 + 3 e devolva o zero no fim.', 'Set the zero aside, do 4 + 3, and put the zero back at the end.'],
  ['add_carry_2d', '47 + 38', '38 é 40 − 2. Some 40 e tire 2.', '38 is 40 − 2. Add 40 and take away 2.'],
  ['add_3d_2d', '300 + 45', 'O 45 entra no lugar dos zeros de 300.', 'The 45 takes the place of the zeros of 300.'],
  ['sub_1d', '10 − 8', 'Pense na soma: quanto falta de 8 para 10?', 'Think of the sum: how far is it from 8 to 10?'],
  ['sub_1d', '12 − 7', '7 é 2 + 5. Tirando 2, você chega a 10.', '7 is 2 + 5. Taking away 2 gets you to 10.'],
  ['sub_2d_1d', '58 − 3', 'Tire só das unidades: 8 − 3. O 50 fica como está.', 'Take only from the ones: 8 − 3. The 50 stays as it is.'],
  ['sub_2d_1d', '50 − 7', '50 é 40 + 10. Tire 7 do 10.', '50 is 40 + 10. Take 7 from the 10.'],
  ['sub_2d_1d', '52 − 9', '9 é 10 − 1. Tire 10 e devolva 1.', '9 is 10 − 1. Take away 10 and give 1 back.'],
  ['sub_2d_1d', '57 − 7', 'As unidades são iguais: 7 − 7 dá zero.', 'The ones are the same: 7 − 7 is zero.'],
  ['sub_no_borrow_2d', '78 − 35', '35 é 30 + 5. Tire uma parte de cada vez, da maior para a menor.', '35 is 30 + 5. Take away one part at a time, the largest first.'],
  ['sub_borrow_2d', '71 − 65', 'Os dois estão perto. Conte de 65 até 71, parando no 70.', 'The two are close. Count from 65 up to 71, with a stop at 70.'],
  ['sub_borrow_2d', '70 − 65', 'Os dois estão perto. Conte de 65 até 70.', 'The two are close. Count from 65 up to 70.'],
  ['sub_borrow_round', '300 − 148', 'Tire 1 dos dois números. A diferença é a mesma, e o empréstimo some.', 'Take 1 from both numbers. The difference is the same, with nothing to borrow.'],
  ['mul_table_2_5', '4 × 7', 'Tabuada do 4, para saber de cor. Ela anda de 4 em 4.', 'The 4 times table, to know by heart. It climbs 4 by 4.'],
  ['mul_table_6_9', '7 × 8', 'Vale saber de cor. Se esquecer, 7 é 5 + 2: parta de 5 × 8.', 'Worth knowing by heart. If you forget, 7 is 5 + 2: start from 5 × 8.'],
  ['mul_table_6_9', '8 × 9', 'Vale saber de cor. Se esquecer, 9 é 10 − 1: parta de 8 × 10.', 'Worth knowing by heart. If you forget, 9 is 10 − 1: start from 8 × 10.'],
  ['mul_table_10_12', '12 × 7', '12 é 10 + 2. Faça vezes 10 e some 2 vezes 7.', '12 is 10 + 2. Do times 10 and add 2 times 7.'],
  ['mul_table_10_12', '3 × 10', 'Vezes 10, cada unidade vira dezena: 3 vira 30.', 'Times 10, each one becomes a ten: 3 becomes 30.'],
  ['mul_2d_1d', '37 × 7', '37 é 40 − 3. Faça vezes 40 e tire 3 vezes 7.', '37 is 40 − 3. Do times 40 and take away 3 times 7.'],
  ['mul_2d_1d', '34 × 5', 'Vezes 5 é a metade de vezes 10. Ache a metade de 34 e faça vezes 10.', 'Times 5 is half of times 10. Find half of 34, then do times 10.'],
  ['mul_near_base_2d', '49 × 21', '49 é 50 − 1. Faça vezes 50 e tire 21 uma vez.', '49 is 50 − 1. Do times 50 and take away 21 once.'],
  ['mul_near_base_2d', '71 × 37', '71 é 70 + 1. Faça vezes 70 e some 37 uma vez.', '71 is 70 + 1. Do times 70 and add 37 once.'],
  ['mul_2d_2d', '40 × 30', 'Guarde os dois zeros, faça 4 × 3 e devolva os zeros no fim.', 'Set the two zeros aside, do 4 × 3, and put them back at the end.'],
  ['div_table', '56 ÷ 8', 'Pense na tabuada do 8: 8 vezes quanto dá 56?', 'Think of the 8 times table: 8 times what makes 56?'],
  ['div_exact_2d_1d', '84 ÷ 6', '84 é 60 + 24. Divida cada parte por 6 e some.', '84 is 60 + 24. Divide each part by 6, then add.'],
  ['div_exact_3d_1d', '735 ÷ 5', 'Dividir por 5 é dobrar e dividir por 10.', 'Dividing by 5 is doubling and dividing by 10.'],
  ['div_exact_3d_1d', '354 ÷ 6', '354 é 360 − 6. Divida os dois por 6 e tire um do outro.', '354 is 360 − 6. Divide both by 6, then subtract.'],
  ['chain_3step', '8 × 7 − 19 + 6', 'Junte os dois últimos antes: − 19 e + 6 dão − 13.', 'Join the last two first: − 19 and + 6 make − 13.'],
  ['chain_3step', '8 × 7 − 6 + 30', 'Vá em ordem: 56 − 6 dá 50, um número redondo.', 'Go in order: 56 − 6 makes 50, a round number.'],
  ['chain_3step', '8 × 7 + 12 − 57', 'Vá em ordem e guarde só o último resultado.', 'Go in order, and keep only the last result in mind.'],
  ['chain_3step', '8 × 7 + 5 − 5', '+ 5 e − 5 se anulam. Sobra a multiplicação.', '+ 5 and − 5 cancel out. Only the product is left.'],
];

it.each(advice)('of %s, %s: %s', (skill, question, inPortuguese, inEnglish) => {
  const { idea } = explain(questionOf(skill, question));
  expect(portuguese.message(idea)).toBe(inPortuguese);
  expect(english.message(idea)).toBe(inEnglish);
});

const textIn = (calculation: Parameters<typeof piecesOf>[1]) => textOf(piecesOf(english, calculation));

describe('the approved shortcut', () => {
  it.each(approved)('of %s, %s = %s', (skill, question, expected, idea) => {
    const explanation = explain(questionOf(skill, question));
    const shown = explanation.kind === 'shortcut' ? explanation.rewritten : explanation.fact.calculation;
    expect(textIn(shown)).toBe(expected);
    expect(explanation.idea.key).toBe(`shortcut.${idea}`);
  });

  it('covers every level', () => {
    expect(new Set(approved.map(([skill]) => skill))).toEqual(new Set(skillTags));
  });
});

it('marks only what the shortcut changed', () => {
  const explanation = explain(questionOf('mul_near_base_2d', '49 × 21'));
  if (explanation.kind !== 'shortcut') throw new Error('Not a shortcut');
  expect(piecesOf(english, explanation.rewritten).filter(({ isNew }) => isNew).map(({ text }) => text.trim())).toEqual([
    '50', '−', '21',
  ]);
});

it('starts a product of two digits from an easier one', () => {
  const explanation = explain(questionOf('mul_near_base_2d', '49 × 21'));
  if (explanation.kind !== 'shortcut') throw new Error('Not a shortcut');
  expect(english.message(explanation.steps[0]?.startWith ?? { key: 'none', values: {} })).toBe('5 × 21');
});

const usedKeys = new Set<string>();

describe.each(skillTags)('for the questions of %s', (skill) => {
  const samples = sampleAny(skill);

  it('gives the right answer again in the new way of writing it, and in the last step', () => {
    for (const question of samples) {
      const explanation = explain(question);
      const { value } = question.answerSpec;
      if (explanation.kind !== 'shortcut') continue;
      for (const language of languages) {
        expect(valueOf(textOf(piecesOf(language, explanation.rewritten))), asked(question)).toBe(value);
      }
      for (const { calculation, result } of explanation.steps) {
        expect(valueOf(textIn(calculation)), asked(question)).toBe(result);
        expect(result, asked(question)).toBeGreaterThan(0);
        expect(String(result).length, asked(question)).toBeLessThanOrEqual(answerCells);
      }
      expect(explanation.steps.at(-1)?.result, asked(question)).toBe(value);
    }
  });

  it('asks in the steps only for what follows from the ones before', () => {
    for (const question of samples) {
      const explanation = explain(question);
      if (explanation.kind !== 'shortcut') continue;
      const { steps } = explanation;
      // The last step uses the results before it, so none of them was for nothing.
      const needed = steps.map(({ calculation }) => calculation.flatMap((term) => (term.kind === 'number' ? [term.value] : [])));
      steps.slice(0, -1).forEach(({ result }, i) => {
        expect(needed.slice(i + 1).flat(), `${asked(question)}: ${result}`).toContain(result);
      });
    }
  });

  it('gives true facts, about the question or its inverse', () => {
    for (const question of samples) {
      const explanation = explain(question);
      if (explanation.kind !== 'fact') continue;
      const { fact, neighbors } = explanation;
      for (const { calculation, result } of [fact, ...neighbors]) {
        expect(valueOf(textIn(calculation)), asked(question)).toBe(result);
      }
      if (neighbors.length > 0) expect(neighbors, asked(question)).toContainEqual(fact);
      const numbers = fact.calculation.flatMap((term) => (term.kind === 'number' ? [term.value] : []));
      expect([...numbers, fact.result], asked(question)).toContain(question.answerSpec.value);
    }
  });

  it('says only what is true, in the two languages', () => {
    for (const question of samples) {
      const explanation = explain(question);
      for (const { key } of withInside(explanation.idea)) usedKeys.add(key);
      for (const language of languages) {
        const idea = language.message(explanation.idea);
        expect(idea, asked(question)).not.toMatch(/[{}]|undefined|NaN|shortcut\./);
        for (const [, left = '', right = ''] of idea.matchAll(new RegExp(`(?<![+−×÷] )(${written}) (?:é|dá|is|makes) (${written})`, 'g'))) {
          expect(valueOf(left), `${asked(question)}: ${idea}`).toBe(valueOf(right));
        }
        const [, kept] = idea.match(new RegExp(`(${number}) (?:fica como está|stays as it is)`)) ?? [];
        if (kept !== undefined) {
          const { value } = question.answerSpec;
          expect(valueOf(kept), `${asked(question)}: ${idea}`).toBe(value - (value % 10));
        }
        const start = explanation.kind === 'shortcut' ? explanation.steps[0]?.startWith : undefined;
        if (start && explanation.kind === 'shortcut') {
          expect(valueOf(language.message(start)) * 10).toBe(explanation.steps[0]?.result);
        }
      }
    }
  });
});

it('has a text for every idea, and an idea for every text', () => {
  const keys = Object.keys(catalogs.en).filter((key) => key.startsWith('shortcut.'));
  const fromTable = approved.flatMap(([skill, question]) => withInside(explain(questionOf(skill, question)).idea).map(({ key }) => key));
  expect([...new Set([...usedKeys, ...fromTable])].filter((key) => key.startsWith('shortcut.')).sort()).toEqual(
    // Every place left with nothing: only when a round number goes away whole.
    keys.filter((key) => key !== 'shortcut.leavesRest' || usedKeys.has(key)).sort(),
  );
  expect(portuguese.message({ key: 'shortcut.addNine', values: {} })).toBe('9 é 10 − 1. Some 10 e tire 1.');
});
