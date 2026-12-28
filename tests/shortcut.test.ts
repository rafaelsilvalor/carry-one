import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { skillTags } from '../src/core/engine/questionList';
import { explain } from '../src/core/engine/shortcut';
import { answerCells } from '../src/ui/run/runView';
import { piecesOf, textOf } from '../src/ui/training/mistakeHelpView';
import { catalogs } from '../src/ui/i18n/catalogs';
import { sampleAny } from './samples';
import { asked, english, languages, portuguese, questionOf, valueOf, withInside, written } from './written';

/** What each level shows, as the maintainer approved it: the question, and what comes after the first equals sign. */
const approved: [SkillTag, string, string, idea: string][] = [
  ['add_1d', '3 + 5', '5 + 3', 'smallSum'],
  ['add_1d', '6 + 4', '6 + 4', 'pairOfTen'],
  ['add_1d', '6 + 9', '9 + 1 + 5', 'addToTen'],
  ['add_2d_1d', '42 + 5', '40 + 2 + 5', 'addUnits'],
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
