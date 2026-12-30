import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import type { Training } from '../src/core/engine/training';
import { shownNumbers } from '../src/ui/run/keeping';
import { startView, updateView, type RunEvent, type RunView } from '../src/ui/run/runView';
import { openTraining } from '../src/ui/training/trainingView';
import { load } from './scenarios';
import climbFile from '../scenarios/climb-add-sub.json';
import { at, scenario, today } from './trainings';

const opened = (level: SkillTag = 'add_carry_2d') => openTraining(scenario, { seed: 'seed-1', today, progress: at(level) });
const type = (digits: number | string): RunEvent[] => [...String(digits)].map((digit) => ({ type: 'digit', digit, at: 1500 }));
const keep: RunEvent = { type: 'keep' };
const drop: RunEvent = { type: 'drop' };
const clear: RunEvent = { type: 'clear' };
const erase: RunEvent = { type: 'erase', bringsBack: true };
const confirm: RunEvent = { type: 'confirm', at: 3000, elapsedMs: 3000, source: 'physical_keyboard' };
const after = (view: RunView<Training>, ...events: RunEvent[]) => events.reduce(updateView, view);
const keeping = (...numbers: number[]) => numbers.flatMap((number) => [...type(number), keep]);

function seen(view: RunView<Training>) {
  if (view.phase === 'ended') throw new Error('The run has ended');
  const shown = shownNumbers(view.keeping).map(({ value }) => value);
  return view.phase === 'question' ? { shown, typed: view.typed } : { shown };
}
const storedIn = (view: RunView<Training>) => view.run.answers.at(-1)?.attempt.kept?.map(({ value }) => value);

/** A Training at this level whose first question is of it. */
function rightAnswer(view: RunView<Training>): number {
  if (view.phase !== 'question') throw new Error('No question');
  return view.run.question.answerSpec.value;
}

describe('to keep', () => {
  it('leaves the number on the screen and empties the field', () => {
    expect(seen(after(opened(), ...keeping(70), ...type(1)))).toEqual({ shown: [70], typed: '1' });
  });

  it('never answers, not even with the right number', () => {
    const view = opened();
    const kept = after(view, ...keeping(rightAnswer(view)));
    expect(kept.phase).toBe('question');
    expect(kept.run).toBe(view.run);
  });

  it('changes nothing without a number, or with every place taken', () => {
    const view = opened();
    expect(after(view, keep)).toBe(view);
    const full = after(view, ...keeping(70, 15), ...type(85));
    expect(after(full, keep)).toBe(full);
    expect(seen(full)).toEqual({ shown: [70, 15], typed: '85' });
  });

  it('changes nothing in a question of one digit', () => {
    const typed = after(opened('add_1d'), ...type(5));
    expect(after(typed, keep)).toBe(typed);
  });

  it('changes nothing in the Climb, where there are no tools', () => {
    const typed = [...type(5)].reduce(updateView, startView({ scenario: load([climbFile]), seed: 'seed-1' }));
    expect(updateView(typed, keep)).toBe(typed);
  });
});

describe('to take off', () => {
  const view = after(opened('add_carry_3d'), ...keeping(500, 120, 14), ...type(6));

  it('the last one, one by its place, or all, without touching what is typed', () => {
    expect(seen(after(view, drop))).toEqual({ shown: [500, 120], typed: '6' });
    expect(seen(after(view, { type: 'drop', id: 0 }))).toEqual({ shown: [120, 14], typed: '6' });
    expect(seen(after(view, clear))).toEqual({ shown: [], typed: '6' });
  });

  it('knows each number even after others have left', () => {
    const without = after(view, { type: 'drop', id: 0 });
    expect(after(without, { type: 'drop', id: 0 })).toBe(without);
    expect(seen(after(without, { type: 'drop', id: 2 }))).toEqual({ shown: [120], typed: '6' });
  });

  it('leaves the others where they are, and the free place is the next to be taken', () => {
    const placesIn = (now: RunView<Training>) => (now.phase === 'ended' ? [] : shownNumbers(now.keeping).map(({ value, place }) => [value, place]));
    const without = after(view, { type: 'drop', id: 0 });
    expect(placesIn(without)).toEqual([[120, 1], [14, 2]]);
    const again = after(without, keep);
    expect(placesIn(again)).toEqual([[120, 1], [14, 2], [6, 0]]);
    // The last one is the last kept, wherever it is.
    expect(placesIn(after(again, drop))).toEqual([[120, 1], [14, 2]]);
  });

  it('changes nothing when there is nothing', () => {
    const empty = opened();
    for (const event of [drop, clear, erase]) expect(after(empty, event)).toBe(empty);
  });

  it('makes room for another', () => {
    expect(seen(after(view, drop, keep))).toEqual({ shown: [500, 120, 6], typed: '' });
  });
});

describe('to erase', () => {
  it('brings the last number back only when the field is empty', () => {
    const view = after(opened(), ...keeping(70, 15), ...type(8));
    expect(seen(after(view, erase))).toEqual({ shown: [70, 15], typed: '' });
    expect(seen(after(view, erase, erase))).toEqual({ shown: [70], typed: '15' });
    expect(seen(after(view, erase, erase, erase, ...type(3)))).toEqual({ shown: [70], typed: '13' });
  });

  it('leaves the numbers alone when it should not bring them back, as with the key held down', () => {
    const view = after(opened(), ...keeping(70, 15), ...type(8), erase);
    expect(after(view, { type: 'erase', bringsBack: false })).toBe(view);
  });
});

describe('the answer', () => {
  it('has every number kept, in order, also the ones taken off', () => {
    const view = opened();
    const answered = after(view, ...keeping(70), erase, erase, ...type(80), keep, ...keeping(15), clear, ...type(rightAnswer(view)), confirm);
    expect(answered).toMatchObject({ phase: 'feedback', moment: 'hit' });
    expect(storedIn(answered)).toEqual([70, 780, 15]);
  });

  it('still shows them under the feedback, and the next question starts without them', () => {
    const view = opened();
    const answered = after(view, ...keeping(70, 15), ...type(rightAnswer(view)), confirm);
    expect(seen(answered)).toEqual({ shown: [70, 15] });
    const next = after(answered, { type: 'feedbackOver', elapsedMs: 0 });
    expect(seen(next)).toEqual({ shown: [], typed: '' });
    expect(storedIn(after(next, ...type(1), confirm))).toBeUndefined();
  });
});
