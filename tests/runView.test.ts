import { describe, expect, it } from 'vitest';
import scenarioFile from '../scenarios/climb-add-sub.json';
import { loadScenario } from '../src/core/scenario/loadScenario';
import {
  holdMs,
  mistakesLeft,
  skipAfterMs,
  startView,
  updateView,
  wrongColumns,
  type RunEvent,
  type RunView,
} from '../src/ui/run/runView';

const loaded = loadScenario([scenarioFile], 'climb-add-sub');
if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
const { scenario } = loaded;
if (scenario.run !== 'climb') throw new Error(`Not a Climb: ${scenario.run}`);

const opened = () => startView({ scenario, seed: 'seed-1' });
const after = (view: RunView, ...events: RunEvent[]) => events.reduce(updateView, view);
const digit = (value: string, at = 1500): RunEvent => ({ type: 'digit', digit: value, at });
const confirm = (at = 3000): RunEvent => ({ type: 'confirm', at, elapsedMs: at, source: 'physical_keyboard' });
const shown = (at = 1000): RunEvent => ({ type: 'shown', at });

function typedIn(view: RunView): string {
  if (view.phase !== 'question') throw new Error(`Not a question: ${view.phase}`);
  return view.typed;
}

function lastAttempt(view: RunView) {
  const given = view.run.answers.at(-1);
  if (!given) throw new Error('No answer yet');
  return given.attempt;
}

/** Answers the question on screen, and stays in its feedback. */
function give(view: RunView, isHit: boolean): RunView {
  if (view.phase !== 'question') throw new Error(`Not a question: ${view.phase}`);
  const { value } = view.run.question.answerSpec;
  return after(view, shown(), ...[...String(isHit ? value : value + 1)].map((d) => digit(d)), confirm());
}

function playing(...hits: boolean[]): RunView {
  return hits.reduce((view, isHit) => after(give(view, isHit), { type: 'feedbackOver', elapsedMs: 0 }), opened());
}

describe('typing', () => {
  it('appends digits, leading zeros included, and stops at four', () => {
    expect(typedIn(after(opened(), shown(), ...[...'012345'].map((d) => digit(d))))).toBe('0123');
  });

  it('erases the last digit, and nothing when there is none', () => {
    expect(typedIn(after(opened(), digit('1'), digit('2'), { type: 'erase', bringsBack: false }))).toBe('1');
    expect(typedIn(after(opened(), { type: 'erase', bringsBack: false }))).toBe('');
  });

  it('keeps the run and its question, so only the answer is drawn again', () => {
    const view = opened();
    expect(after(view, shown(), digit('1'), { type: 'erase', bringsBack: false }).run).toBe(view.run);
  });

  it('ignores a confirmation without digits', () => {
    const view = after(opened(), shown());
    expect(after(view, confirm())).toBe(view);
  });
});

describe('time', () => {
  it('goes from the question on screen to the confirmation, and to the first digit', () => {
    const view = after(opened(), shown(1000), digit('9', 1400), { type: 'erase', bringsBack: false }, digit('8', 2000), confirm(3250.5));
    expect(lastAttempt(view)).toMatchObject({ latencyMs: 2250.5, firstKeyMs: 400 });
  });

  it('does not lose a digit that comes before the question is painted', () => {
    const view = after(opened(), digit('9', 900), shown(910), confirm(1000));
    expect(lastAttempt(view)).toMatchObject({ typed: '9', latencyMs: 100, firstKeyMs: 0 });
  });

  it('leaves a pause out of the time of the question, before and after the first key', () => {
    const before = after(opened(), shown(1000), { type: 'resume', from: 1500, to: 21_500 }, digit('9', 21_900), confirm(22_000));
    expect(before.run.answers[0]?.attempt).toMatchObject({ latencyMs: 1000, firstKeyMs: 900 });
    const later = after(opened(), shown(1000), digit('9', 1400), { type: 'resume', from: 1500, to: 21_500 }, confirm(22_000));
    expect(later.run.answers[0]?.attempt).toMatchObject({ latencyMs: 1000, firstKeyMs: 400 });
  });

  it('counts only from the end of a pause that was there before the question', () => {
    const view = after(opened(), shown(1000), { type: 'resume', from: 200, to: 5000 }, digit('9', 5300), confirm(5400));
    expect(view.run.answers[0]?.attempt).toMatchObject({ latencyMs: 400, firstKeyMs: 300 });
  });

  it('is never negative', () => {
    const view = after(opened(), shown(1000), digit('9', 990), confirm(980));
    expect(lastAttempt(view)).toMatchObject({ latencyMs: 0, firstKeyMs: 0 });
  });

  it('does not count the feedback', () => {
    const next = after(opened(), shown(0), digit('9', 10), confirm(20), { type: 'feedbackOver', elapsedMs: 0 });
    const view = after(next, shown(5000), digit('9', 5100), confirm(5300));
    expect(lastAttempt(view)).toMatchObject({ latencyMs: 300, firstKeyMs: 100 });
  });

  it('records what confirmed the answer', () => {
    const view = after(opened(), shown(), digit('9'), { type: 'confirm', at: 2000, elapsedMs: 0, source: 'on_screen_keypad' });
    expect(lastAttempt(view).inputSource).toBe('on_screen_keypad');
  });
});

describe('feedback', () => {
  it.each([
    ['an ordinary hit', [], true, 'hit'],
    ['a mistake', [], false, 'miss'],
    ['the hit that goes up a rung', [true, true, true, true], true, 'rung'],
    // One mistake moves the tenth in a row away from a new rung.
    ['the tenth in a row', [true, false, ...Array<boolean>(9).fill(true)], true, 'streak'],
    ['a new rung with the tenth in a row', Array<boolean>(9).fill(true), true, 'rung'],
    ['the eleventh in a row', Array<boolean>(10).fill(true), true, 'hit'],
  ])('of %s', (_name, before, isHit, moment) => {
    expect(give(playing(...before), isHit)).toMatchObject({ phase: 'feedback', moment });
  });

  it('ignores digits and erasing, which cannot be for a question not seen yet', () => {
    const view = give(opened(), false);
    expect(after(view, digit('5', 99_000), { type: 'erase', bringsBack: false })).toBe(view);
    expect(typedIn(after(view, digit('5'), { type: 'feedbackOver', elapsedMs: 0 }))).toBe('');
  });

  it('is skipped by a confirmation, but not by the second tap of a double one', () => {
    const view = give(opened(), false);
    expect(after(view, confirm(3000 + skipAfterMs - 1))).toBe(view);
    expect(after(view, confirm(3000 + skipAfterMs)).phase).toBe('question');
  });

  it('lasts longer on a mistake than on a hit', () => {
    // Time to read two numbers, and compare them.
    expect(holdMs.miss).toBeGreaterThanOrEqual(2000);
    expect(holdMs.hit).toBeLessThanOrEqual(600);
  });
});

describe('the end', () => {
  it('comes after the feedback of the last mistake, which cannot be skipped', () => {
    const last = give(playing(false, false), false);
    expect(last.phase).toBe('feedback');
    expect(after(last, confirm(99_000))).toBe(last);
    expect(after(last, { type: 'feedbackOver', elapsedMs: 0 })).toMatchObject({
      phase: 'ended',
      run: { result: { outcome: 'mistakes', mistakes: 3 } },
    });
  });

  it('comes at the top, whose last hit is not a new rung', () => {
    const count = scenario.rungs.length * scenario.levelUp.hits;
    const last = give(playing(...Array<boolean>(count - 1).fill(true)), true);
    expect(last).toMatchObject({ phase: 'feedback', moment: 'hit' });
    expect(after(last, { type: 'feedbackOver', elapsedMs: 0 })).toMatchObject({ phase: 'ended', run: { result: { outcome: 'top' } } });
  });

  it('comes at once on leaving, and nothing changes it', () => {
    const view = after(playing(true), { type: 'leave', elapsedMs: 0 });
    expect(view).toMatchObject({ phase: 'ended', run: { result: { outcome: 'left', countsForRecord: false } } });
    expect(after(view, shown(), digit('1'), confirm(), { type: 'feedbackOver', elapsedMs: 0 }, { type: 'leave', elapsedMs: 0 })).toBe(view);
  });
});

it('counts the mistakes left from the scenario', () => {
  expect(mistakesLeft(opened().run)).toBe(3);
  expect(mistakesLeft(playing(true, false).run)).toBe(2);
  expect(mistakesLeft(give(playing(false, false), false).run)).toBe(0);
});

describe('the columns of a mistake', () => {
  it.each([
    ['one digit', '724', 734, [' 7', ' 3*', ' 4']],
    ['a digit too few', '34', 734, [' 7*', ' 3', ' 4']],
    ['a digit too few before a zero', '4', 104, [' 1*', ' 0', ' 4']],
    ['a digit too many', '1734', 734, [' *', ' 7', ' 3', ' 4']],
    ['zeros at the front, which are not mistakes', '0724', 734, [' ', ' 7', ' 3*', ' 4']],
  ])('are compared from the units: %s', (_name, typed, right, expected) => {
    const seen = wrongColumns(typed, right).map(({ digit: d, isWrong }) => ` ${d}${isWrong ? '*' : ''}`);
    expect(seen).toEqual(expected);
  });
});
