import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { questionList, skillTags } from '../src/core/engine/questionList';
import { explain, toolFor } from '../src/core/engine/shortcut';
import { slotsOf, toggleTool, tools, type Tool } from '../src/core/engine/tools';
import { readTools, saveTools } from '../src/storage/settings';
import { questionOf } from './written';

describe('the choice before a Training', () => {
  it('puts one more, and takes off one that is there', () => {
    expect(toggleTool([], 'line')).toEqual(['line']);
    expect(toggleTool(['line'], 'places')).toEqual(['line', 'places']);
    expect(toggleTool(['line', 'places'], 'line')).toEqual(['places']);
    expect(toggleTool(['places'], 'places')).toEqual([]);
  });

  it('gives the place of the oldest one to a third', () => {
    expect(toggleTool(['line', 'places'], 'rounding')).toEqual(['places', 'rounding']);
    expect(toggleTool(['places', 'rounding'], 'line')).toEqual(['rounding', 'line']);
  });
});

describe('the saved choice', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (saved?: string) => {
    const items = new Map(saved === undefined ? [] : [['carry-one.tools', saved]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
    });
  };

  it('is Places until someone chooses, and then what was chosen, in its order', () => {
    stub();
    expect(readTools()).toEqual(['places']);
    for (const chosen of [['rounding', 'line'], ['line'], []] as Tool[][]) {
      saveTools(chosen);
      expect(readTools()).toEqual(chosen);
    }
  });

  it('leaves out what the game does not have, a repeated one and a third', () => {
    stub('balance line line places rounding');
    expect(readTools()).toEqual(['line', 'places']);
  });
});

describe('the room of each tool', () => {
  it.each<[SkillTag, string]>([
    ['add_1d', '7 + 5'],
    ['add_carry_3d', '356 + 278'],
    ['chain_3step', '8 × 7 − 19 + 6'],
  ])('is the same in any question for Line and Rounding: %s', (skillTag, written) => {
    const { prompt } = questionOf(skillTag, written);
    expect(slotsOf('line', prompt)).toBe(4);
    expect(slotsOf('rounding', prompt)).toBe(2);
  });
});

describe('the tool that goes with a shortcut', () => {
  const toolIn = (skillTag: SkillTag, written: string) => {
    const question = questionOf(skillTag, written);
    return toolFor(question, explain(question));
  };

  it.each<[SkillTag, string, Tool]>([
    ['add_no_carry_2d', '42 + 35', 'places'],
    ['sub_no_borrow_3d', '785 − 342', 'places'],
    ['div_exact_2d_1d', '84 ÷ 6', 'places'],
    ['add_2d_1d', '42 + 5', 'places'],
    ['mul_2d_1d', '34 × 6', 'places'],
    ['add_2d_1d', '47 + 8', 'line'],
    ['sub_2d_1d', '52 − 7', 'line'],
    ['sub_borrow_2d', '71 − 65', 'line'],
    ['sub_borrow_round', '300 − 290', 'line'],
    ['chain_3step', '8 × 7 + 12 − 57', 'line'],
    ['add_carry_2d', '47 + 38', 'rounding'],
    ['sub_borrow_3d', '523 − 187', 'rounding'],
    ['add_2d_1d', '47 + 9', 'rounding'],
    ['div_exact_3d_1d', '354 ÷ 6', 'rounding'],
    ['mul_near_base_2d', '49 × 21', 'rounding'],
  ])('%s, %s: %s', (skillTag, written, tool) => {
    expect(toolIn(skillTag, written)).toBe(tool);
  });

  // Known by heart, or of a tool that the game does not have yet.
  it.each<[SkillTag, string]>([
    ['add_1d', '5 + 3'],
    ['mul_table_2_5', '4 × 7'],
    ['mul_table_6_9', '7 × 8'],
    ['mul_table_6_9', '9 × 7'],
    ['sub_borrow_round', '300 − 148'],
    ['mul_2d_1d', '34 × 5'],
    ['div_exact_3d_1d', '735 ÷ 5'],
  ])('is none in %s, %s', (skillTag, written) => {
    expect(toolIn(skillTag, written)).toBeUndefined();
  });

  it('always has room for a number in that question', () => {
    for (const skillTag of skillTags) {
      const list = questionList(skillTag, 'room');
      for (let i = 0; i < 300; i += 1) {
        const question = list.next().value;
        const tool = toolFor(question, explain(question));
        if (tool !== undefined) expect(slotsOf(tool, question.prompt)).toBeGreaterThan(0);
      }
    }
  });

  it('is left out only on purpose', () => {
    const without = new Set<string>();
    for (const skillTag of skillTags) {
      const list = questionList(skillTag, 'ideas');
      for (let i = 0; i < 300; i += 1) {
        const question = list.next().value;
        const explanation = explain(question);
        if (toolFor(question, explanation) === undefined) without.add(explanation.idea.key.replace('shortcut.', ''));
      }
    }
    expect([...without].sort()).toEqual([
      // Known by heart.
      'anchor.add', 'anchor.subtract', 'fillZero', 'leavesRest', 'pairOfTen', 'sameUnits', 'smallSum', 'table', 'thinkOfSum', 'timesTen', 'undoTable',
      // Of no tool in the game.
      'cancel', 'divideByFive', 'join', 'keepZero', 'keepZeros', 'oneFromBoth', 'openTen', 'timesFive',
    ].sort());
  });

  it('exists for every tool', () => expect(tools).toEqual(['places', 'line', 'rounding']));
});
