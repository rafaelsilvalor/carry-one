import { describe, expect, it } from 'vitest';
import type { Question, SkillTag } from '../src/core/engine/question';
import { skillTags } from '../src/core/engine/questionList';
import type { ErrorType } from '../src/core/telemetry/attempt';
import { gradeAnswer } from '../src/core/validators/gradeAnswer';
import { sample, sampleAny, type OperationQuestion } from './samples';

const operators = { '+': 'add', '-': 'subtract', '×': 'multiply', '÷': 'divide' } as const;
const levelOf = { add: 'add_carry_2d', subtract: 'sub_borrow_2d', multiply: 'mul_2d_1d', divide: 'div_table' } as const;

/** Reads "47 + 38 = 85". The right answer is written out, not computed here. */
function question(text: string): Question {
  const [left, sign, right, , value] = text.split(' ');
  const operator = operators[sign as keyof typeof operators];
  return {
    skillTag: levelOf[operator],
    prompt: { kind: 'operation', operator, left: Number(left), right: Number(right) },
    answerSpec: { kind: 'exact_number', value: Number(value) },
  };
}

function errorIn(text: string, typed: string): ErrorType | null | undefined {
  return gradeAnswer(question(text), typed)?.errorType;
}

describe('gradeAnswer', () => {
  it.each(['85', '085', ' 85 '])('has no error type for a right answer: "%s"', (typed) => {
    expect(gradeAnswer(question('47 + 38 = 85'), typed)).toEqual({ isCorrect: true, errorType: null });
  });

  it.each(['', '   '])('gives nothing for an empty answer: "%s"', (typed) => {
    expect(gradeAnswer(question('47 + 38 = 85'), typed)).toBeNull();
  });

  it('gives a wrong answer its error type', () => {
    expect(gradeAnswer(question('47 + 38 = 85'), '75')).toEqual({ isCorrect: false, errorType: 'missed_carry' });
  });

  it.each(['12', '7e1', '-75', '75.0', 'abc'])('does not guess: "%s"', (typed) => {
    expect(errorIn('47 + 38 = 85', typed)).toBe('unknown');
  });
});

describe('missed_carry', () => {
  it.each([
    ['47 + 38 = 85', '75'],
    ['47 + 38 = 85', '075'],
    ['7 + 5 = 12', '2'],
    // The leading carry is a carry like any other (docs/adr/0005).
    ['72 + 65 = 137', '37'],
    // Without the carry of the units, the tens do not reach 10.
    ['47 + 58 = 105', '95'],
    ['47 + 58 = 105', '5'],
    // Two carries: the first dropped, the second, both.
    ['478 + 256 = 734', '724'],
    ['478 + 256 = 734', '634'],
    ['478 + 256 = 734', '624'],
  ])('%s, typed %s', (text, typed) => {
    expect(errorIn(text, typed)).toBe('missed_carry');
  });

  it('needs a carry in that column', () => {
    expect(errorIn('42 + 35 = 77', '67')).not.toBe('missed_carry');
    expect(errorIn('47 + 38 = 85', '65')).not.toBe('missed_carry');
  });
});

describe('missed_carry in a product', () => {
  it.each([
    // 6 × 4 = 24 and 6 × 3 = 18: the 2 did not go in.
    ['34 × 6 = 204', '184'],
    ['6 × 34 = 204', '184'],
    ['12 × 7 = 84', '74'],
    ['99 × 9 = 891', '811'],
  ])('%s, typed %s', (text, typed) => {
    expect(errorIn(text, typed)).toBe('missed_carry');
  });

  it.each([
    ['the units make no carry', '32 × 3 = 96', '86'],
    // The last product is written whole, so nothing is carried from it.
    ['the hundreds are not a carry', '34 × 6 = 204', '4'],
    ['a table is remembered, not worked out in columns', '7 × 8 = 56', '6'],
    ['two numbers of two digits have more than one method', '34 × 26 = 884', '864'],
  ])('%s: %s, typed %s', (_reason, text, typed) => {
    expect(errorIn(text, typed)).not.toBe('missed_carry');
  });
});

describe('neighbor_product', () => {
  it.each([
    ['7 × 8 = 56', '48'],
    ['7 × 8 = 56', '64'],
    ['7 × 8 = 56', '49'],
    ['7 × 8 = 56', '63'],
    ['34 × 6 = 204', '210'],
    // 50 × 27 without taking the 27 away (docs/adr/0014).
    ['49 × 27 = 1323', '1350'],
  ])('%s, typed %s', (text, typed) => {
    expect(errorIn(text, typed)).toBe('neighbor_product');
  });

  it.each<[string, string, ErrorType]>([
    ['7 × 8 = 56', '42', 'unknown'],
    // Both numbers one off.
    ['7 × 8 = 56', '72', 'unknown'],
    // The next one in the table, 63 ÷ 7, is already one away.
    ['56 ÷ 7 = 8', '9', 'off_by_one'],
    ['56 ÷ 7 = 8', '15', 'unknown'],
    ['7 + 8 = 15', '22', 'unknown'],
  ])('%s, typed %s: %s', (text, typed, expected) => {
    expect(errorIn(text, typed)).toBe(expected);
  });
});

describe('missed_borrow', () => {
  it.each([
    // Borrowed, but the next column was not lowered.
    ['72 - 38 = 34', '44'],
    ['13 - 7 = 6', '16'],
    ['300 - 148 = 152', '162'],
    ['300 - 148 = 152', '252'],
    ['300 - 148 = 152', '262'],
    // Did not borrow: took the smaller digit from the larger.
    ['72 - 38 = 34', '46'],
    ['523 - 187 = 336', '464'],
    // One column each way: the units turned around, the tens borrowed and paid.
    ['523 - 187 = 336', '344'],
  ])('%s, typed %s', (text, typed) => {
    expect(errorIn(text, typed)).toBe('missed_borrow');
  });

  // Worked out by hand: 3 ways for the units, then 3 for the tens, less the right one.
  it('523 - 187 has 8 such answers and no other', () => {
    const typed = Array.from({ length: 1000 }, (_, i) => String(i));
    expect(typed.filter((answer) => errorIn('523 - 187 = 336', answer) === 'missed_borrow')).toEqual(
      ['344', '346', '436', '444', '446', '464', '466', '476'],
    );
  });

  // In 303 - 198 the tens have nothing left to turn around after lending to the units.
  it('303 - 198 never makes a column of two digits', () => {
    expect(errorIn('303 - 198 = 105', '205')).toBe('missed_borrow');
    expect(errorIn('303 - 198 = 105', '305')).toBe('unknown');
  });

  it('needs a borrow in that column', () => {
    expect(errorIn('78 - 35 = 43', '53')).not.toBe('missed_borrow');
    expect(errorIn('72 - 38 = 34', '24')).not.toBe('missed_borrow');
  });
});

describe('the other types', () => {
  it.each<[string, string, ErrorType]>([
    ['42 + 35 = 77', '76', 'off_by_one'],
    ['42 + 35 = 77', '78', 'off_by_one'],
    ['42 + 35 = 77', '67', 'off_by_ten'],
    ['42 + 35 = 77', '87', 'off_by_ten'],
    ['47 + 38 = 85', '58', 'swapped_digits'],
    ['421 + 356 = 777', '775', 'unknown'],
    ['214 + 115 = 329', '239', 'swapped_digits'],
    ['214 + 115 = 329', '923', 'swapped_digits'],
    // Three digits moved, not two.
    ['214 + 115 = 329', '932', 'unknown'],
    // 5 is a lost zero, not 05.
    ['20 + 30 = 50', '5', 'unknown'],
    ['47 + 38 = 85', '60', 'unknown'],
  ])('%s, typed %s: %s', (text, typed, expected) => {
    expect(errorIn(text, typed)).toBe(expected);
  });
});

// docs/adr/0007
describe('when two types fit, the one that explains the calculation wins', () => {
  it.each<[string, string, ErrorType]>([
    ['47 + 38 = 85', '75', 'missed_carry'],
    ['72 - 38 = 34', '44', 'missed_borrow'],
  ])('%s, typed %s: %s, not off_by_ten', (text, typed, expected) => {
    expect(errorIn(text, typed)).toBe(expected);
  });

  // Units: 9, unpaid. Tens: 4 - 0 instead of 0 - 4. The digits are also those of 459.
  it('500 - 41 = 459, typed 549: missed_borrow, not swapped_digits', () => {
    expect(errorIn('500 - 41 = 459', '549')).toBe('missed_borrow');
  });

  // docs/adr/0017
  it.each<[string, string, ErrorType, ErrorType]>([
    ['12 × 7 = 84', '74', 'missed_carry', 'off_by_ten'],
    ['10 × 7 = 70', '80', 'neighbor_product', 'off_by_ten'],
    ['9 × 5 = 45', '54', 'neighbor_product', 'swapped_digits'],
  ])('%s, typed %s: %s, not %s', (text, typed, expected) => {
    expect(errorIn(text, typed)).toBe(expected);
  });
});

// The oracles work on whole numbers and place values; the code works digit by digit.
describe('over the questions of every level', () => {
  const places = [10, 100, 1000];

  function typesOf(drawn: Question, answers: number[]): (ErrorType | null | undefined)[] {
    return answers.map((answer) => gradeAnswer(drawn, String(answer))?.errorType);
  }

  function levels(area: 'add' | 'sub' | 'mul' | 'div'): SkillTag[] {
    return skillTags.filter((skill) => skill.startsWith(`${area}_`));
  }

  it.each(skillTags)('%s: the right answer has no error type, and its neighbours have one', (skill) => {
    for (const drawn of sampleAny(skill)) {
      const { value } = drawn.answerSpec;
      expect(gradeAnswer(drawn, String(value))).toEqual({ isCorrect: true, errorType: null });
      expect(typesOf(drawn, [value - 1, value + 1])).toEqual(['off_by_one', 'off_by_one']);
    }
  });

  /** Forgetting the carry into a place takes that place from the total, if it still carries there. */
  function forgottenCarries({ prompt: { left, right } }: OperationQuestion): number[] {
    let totals = [left + right];
    for (const place of places) {
      const carriesInto = (total: number) => (left % place) + (right % place) - (left + right - total) >= place;
      totals = [...totals, ...totals.filter(carriesInto).map((total) => total - place)];
    }
    return totals.slice(1);
  }

  it.each(levels('add'))('%s: missed_carry is exactly the answers with a forgotten carry', (skill) => {
    const mistaken: string[] = [];
    for (const drawn of sample(skill)) {
      const forgotten = new Set(forgottenCarries(drawn));
      const near = [0, 1, 9, 10, 11, 90, 99, 100, 101, 110, 111, 1000, 1010, 1100, 1110].flatMap((gap) => [
        drawn.answerSpec.value - gap,
        drawn.answerSpec.value + gap,
      ]);
      for (const answer of [...forgotten, ...near.filter((candidate) => candidate >= 0)]) {
        const recognized = gradeAnswer(drawn, String(answer))?.errorType === 'missed_carry';
        if (recognized !== forgotten.has(answer)) mistaken.push(`${JSON.stringify(drawn.prompt)} typed ${answer}`);
      }
    }
    expect(mistaken).toEqual([]);
  });

  it.each<SkillTag>(['add_carry_2d', 'add_carry_3d'])('%s: every sum has a missed_carry answer', (skill) => {
    expect(sample(skill).filter((drawn) => forgottenCarries(drawn).length === 0)).toEqual([]);
  });

  it.each<SkillTag>(['add_no_carry_2d', 'add_no_carry_3d'])('%s: no answer is missed_carry', (skill) => {
    for (const drawn of sample(skill).slice(0, 100)) {
      expect(typesOf(drawn, Array.from({ length: 1100 }, (_, answer) => answer))).not.toContain('missed_carry');
    }
  });

  it.each(levels('sub'))('%s: missed_borrow needs a borrow, and any borrow can be missed', (skill) => {
    for (const drawn of sample(skill)) {
      const { left, right } = drawn.prompt;
      const { value } = drawn.answerSpec;
      const borrowed = places.filter((place) => left % place < right % place);
      expect(typesOf(drawn, borrowed.map((place) => value + place))).toEqual(borrowed.map(() => 'missed_borrow'));

      const turnedAround = [1, 10, 100]
        .map((place) => Math.abs((Math.floor(left / place) % 10) - (Math.floor(right / place) % 10)) * place)
        .reduce((sum, column) => sum + column, 0);
      expect(gradeAnswer(drawn, String(turnedAround))?.errorType).toBe(borrowed.length > 0 ? 'missed_borrow' : null);
    }
  });

  it.each<SkillTag>(['sub_no_borrow_2d', 'sub_no_borrow_3d'])('%s: no answer is missed_borrow', (skill) => {
    for (const drawn of sample(skill).slice(0, 100)) {
      expect(typesOf(drawn, Array.from({ length: 1100 }, (_, answer) => answer))).not.toContain('missed_borrow');
    }
  });

  /** The only products with a carry: two digits by one. */
  const carryingProducts: SkillTag[] = ['mul_table_10_12', 'mul_2d_1d'];
  const others = [...levels('mul'), ...levels('div')].filter((skill) => !carryingProducts.includes(skill));

  it.each(others)('%s: no answer misses a carry or a borrow', (skill) => {
    for (const drawn of sample(skill).slice(0, 100)) {
      const types = typesOf(drawn, Array.from({ length: 1100 }, (_, answer) => answer));
      expect(types).not.toContain('missed_carry');
      expect(types).not.toContain('missed_borrow');
    }
  });

  it.each(levels('mul'))('%s: the types of a product are exactly these answers', (skill) => {
    const mistaken: string[] = [];
    for (const drawn of sample(skill).slice(0, 50)) {
      const { left, right } = drawn.prompt;
      const { value } = drawn.answerSpec;
      const neighbors = [(left - 1) * right, (left + 1) * right, left * (right - 1), left * (right + 1)];
      const [digit, other] = left < right ? [left, right] : [right, left];
      // 34 × 6 without the 20 of 24.
      const carried = Math.floor(((other % 10) * digit) / 10) * 10;
      const forgotten = digit < 10 && other >= 10 && carried > 0 ? value - carried : null;
      for (let answer = 0; answer <= value + 200; answer += 1) {
        const type = gradeAnswer(drawn, String(answer))?.errorType;
        const expected = answer === forgotten ? 'missed_carry' : neighbors.includes(answer) ? 'neighbor_product' : 'other';
        const found = type === 'missed_carry' || type === 'neighbor_product' ? type : 'other';
        if (found !== expected || type === 'missed_borrow') mistaken.push(`${left} × ${right} typed ${answer}: ${type}`);
      }
    }
    expect(mistaken).toEqual([]);
  });

  it.each(skillTags.filter((skill) => !skill.startsWith('mul_')))('%s: no answer is a neighbor product', (skill) => {
    for (const drawn of sampleAny(skill).slice(0, 100)) {
      const types = typesOf(drawn, Array.from({ length: 1100 }, (_, answer) => answer));
      expect(types).not.toContain('neighbor_product');
    }
  });

  it('chain_3step: no answer misses a carry or a borrow, even with a sum as its last step', () => {
    for (const drawn of sampleAny('chain_3step').slice(0, 100)) {
      const types = typesOf(drawn, Array.from({ length: 300 }, (_, answer) => answer));
      expect(types).not.toContain('missed_carry');
      expect(types).not.toContain('missed_borrow');
    }
  });
});
