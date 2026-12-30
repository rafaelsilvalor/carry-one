import { describe, expect, it } from 'vitest';
import type { Sprint } from '../src/core/engine/sprint';
import { updateView, type RunEvent, type RunView } from '../src/ui/run/runView';
import { clockText, openSprint, secondsLeft, spokenSeconds } from '../src/ui/run/sprintView';
import { scenario } from './sprints';

const opened = () => openSprint({ scenario, seed: 'seed-1' });
const after = (view: RunView<Sprint>, ...events: RunEvent[]) => events.reduce(updateView, view);
const over = scenario.durationMs;

/** Types an answer to the question on the screen, and confirms it at a moment of the run. */
function give(view: RunView<Sprint>, isHit: boolean, elapsedMs: number): RunView<Sprint> {
  if (view.phase !== 'question') throw new Error(`Not a question: ${view.phase}`);
  const typed = String(view.run.question.answerSpec.value + (isHit ? 0 : 1));
  const digits = [...typed].map((digit): RunEvent => ({ type: 'digit', digit, at: elapsedMs }));
  return after(view, { type: 'shown', at: elapsedMs - 900 }, ...digits, { type: 'confirm', at: elapsedMs, elapsedMs, source: 'physical_keyboard' });
}

describe('the end of the time', () => {
  it('takes away the open question, which does not count as a mistake', () => {
    const next = after(give(opened(), true, 5000), { type: 'feedbackOver', elapsedMs: 5500 }, { type: 'digit', digit: '1', at: over - 10 });
    const ended = after(next, { type: 'time', elapsedMs: over });
    expect(ended).toMatchObject({ phase: 'ended', run: { result: { outcome: 'time', hits: 1, mistakes: 0, countsForRecord: true } } });
  });

  it('is only when the time is over', () => {
    const view = opened();
    expect(after(view, { type: 'time', elapsedMs: over - 1 })).toBe(view);
  });

  it('goes straight to the end with a late Enter, without the feedback of the answer before', () => {
    const next = after(give(opened(), false, 5000), { type: 'feedbackOver', elapsedMs: 7200 });
    const ended = give(next, true, over + 1);
    expect(ended).toMatchObject({ phase: 'ended', run: { result: { outcome: 'time', hits: 0, mistakes: 1 } } });
  });

  it('goes straight to the end with a late Enter on the first question', () => {
    expect(give(opened(), true, over + 1)).toMatchObject({ phase: 'ended', run: { answers: [], result: { outcome: 'time' } } });
  });

  it('waits for the feedback on the screen, and then brings no other question', () => {
    const feedback = give(opened(), false, over - 1000);
    expect(after(feedback, { type: 'time', elapsedMs: over - 1 })).toBe(feedback);
    // The run is whole at once, to be saved, and the same feedback goes on.
    const whole = after(feedback, { type: 'time', elapsedMs: over });
    expect(whole).toMatchObject({ phase: 'feedback', moment: 'miss', run: { result: { outcome: 'time', mistakes: 1, countsForRecord: true } } });
    expect(after(whole, { type: 'time', elapsedMs: over + 9 })).toBe(whole);
    expect(after(whole, { type: 'feedbackOver', elapsedMs: over + 1200 })).toMatchObject({ phase: 'ended', run: whole.run });
    expect(after(feedback, { type: 'feedbackOver', elapsedMs: over + 1200 })).toMatchObject({ phase: 'ended', run: { result: { outcome: 'time', mistakes: 1 } } });
    const skipped = after(feedback, { type: 'confirm', at: over + 10, elapsedMs: over + 10, source: 'physical_keyboard' });
    expect(skipped).toMatchObject({ phase: 'ended', run: { result: { outcome: 'time' } } });
  });

  it('still shows the feedback of an answer at the last instant', () => {
    const feedback = give(opened(), true, over);
    expect(feedback).toMatchObject({ phase: 'feedback', moment: 'hit', run: { state: 'ended' } });
    expect(after(feedback, { type: 'feedbackOver', elapsedMs: over + 500 }).phase).toBe('ended');
  });
});

it('gives every hit the same short wait, the tenth in a row too', () => {
  let view = opened();
  for (let i = 1; i <= 10; i += 1) {
    view = give(view, true, i * 1000);
    expect(view).toMatchObject({ phase: 'feedback', moment: 'hit' });
    if (i < 10) view = after(view, { type: 'feedbackOver', elapsedMs: i * 1000 + 500 });
  }
  expect(view.run.streak).toBe(10);
});

describe('the clock', () => {
  it('starts whole and says zero only at the end', () => {
    expect([0, 1, 1000, over - 1, over, over + 5000].map((ms) => clockText(secondsLeft(over, ms)))).toEqual([
      '2:00', '2:00', '1:59', '0:01', '0:00', '0:00',
    ]);
  });

  it('is said few times, and never at the start', () => {
    const said = Array.from({ length: 121 }, (_, i) => spokenSeconds(over, 120 - i));
    expect(said.filter((seconds, i) => seconds !== said[i - 1])).toEqual([null, 60, null, 30, null, 10, null]);
    expect(said[60]).toBe(60);
    // Back from another tab with 35 seconds, it does not say 60.
    expect(spokenSeconds(over, 35)).toBeNull();
    expect(spokenSeconds(60_000, 60)).toBeNull();
    expect(spokenSeconds(60_000, 30)).toBe(30);
  });
});
