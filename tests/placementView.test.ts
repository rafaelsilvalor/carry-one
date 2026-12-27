import { describe, expect, it } from 'vitest';
import { answerPlacement, leavePlacement, startPlacement, type Placement } from '../src/core/engine/placement';
import { minutesOfWholeTest, openPlacement, placeIn, summaryOf } from '../src/ui/training/placementView';
import { updateView } from '../src/ui/run/runView';
import { scenario, track } from './trainings';

function give(run: Placement, isHit: boolean, latencyMs = 2000): Placement {
  if (run.state === 'ended') throw new Error('The test has ended');
  const typed = String(run.question.answerSpec.value + (isHit ? 0 : 1));
  return answerPlacement(run, { typed, latencyMs, firstKeyMs: 0, inputSource: 'physical_keyboard' });
}
const giveMany = (run: Placement, count: number, isHit = true) =>
  Array.from({ length: count }).reduce<Placement>((before) => give(before, isHit), run);
const start = () => startPlacement(scenario, 'seed-1');

it('says how long the whole track takes, in round minutes', () => {
  // 5 questions in the reference time of each of the 27 levels are 17 min 33 s, and the feedbacks 1 min 8 s.
  expect(minutesOfWholeTest(scenario)).toBe(20);
});

describe('the corner', () => {
  const answered = (count: number) => {
    let view = openPlacement(scenario, 'seed-1');
    for (let i = 0; i < count; i += 1) {
      if (view.phase === 'feedback') view = updateView(view, { type: 'feedbackOver' });
      if (view.phase !== 'question') throw new Error('No question');
      for (const digit of String(view.run.question.answerSpec.value)) view = updateView(view, { type: 'digit', digit, at: 0 });
      view = updateView(view, { type: 'confirm', at: 1000, source: 'physical_keyboard' });
    }
    if (view.phase === 'ended') throw new Error('The test has ended');
    return view;
  };

  it('says the level and the question on the screen', () => {
    expect(placeIn(answered(0))).toEqual({ level: 1, question: 1 });
  });

  it('stays on the answered question while its feedback is on the screen', () => {
    const last = answered(5);
    expect(last).toMatchObject({ phase: 'feedback', moment: 'hit' });
    expect(placeIn(last)).toEqual({ level: 1, question: 5 });
    const next = updateView(last, { type: 'feedbackOver' });
    if (next.phase === 'ended') throw new Error('The test has ended');
    expect(placeIn(next)).toEqual({ level: 2, question: 1 });
  });
});

describe('the end', () => {
  it('says where the Training starts, why, and the time of each tested level', () => {
    expect(summaryOf(leavePlacement(giveMany(giveMany(start(), 5), 5, false)))).toEqual({
      level: 'skill.sub_1d',
      why: { key: 'placement.stopped', values: { hitsToPass: 4, questions: 5 } },
      times: [
        { name: 'skill.add_1d', seconds: 1.8 },
        { name: 'skill.sub_1d', seconds: 3 },
      ],
      timesHelp: [{ key: 'placement.times' }, { key: 'placement.passedTimes', values: { percent: 90 } }, { key: 'placement.referenceTime' }],
    });
  });

  it('does not speak of levels passed when there was none', () => {
    const { times, timesHelp } = summaryOf(leavePlacement(giveMany(start(), 5, false)));
    expect(times).toEqual([{ name: 'skill.add_1d', seconds: 3 }]);
    expect(timesHelp.map(({ key }) => key)).toEqual(['placement.times', 'placement.referenceTime']);
  });

  it('at the top, has a measured time in every level', () => {
    const { level, why, times, timesHelp } = summaryOf(leavePlacement(giveMany(start(), 5 * track.length)));
    expect(level).toBe('skill.mul_2d_2d');
    expect(why.key).toBe('placement.top');
    expect(times).toHaveLength(27);
    expect(timesHelp.map(({ key }) => key)).toEqual(['placement.times', 'placement.passedTimes']);
  });

  it('after leaving, starts where the person was', () => {
    const { level, why, times } = summaryOf(leavePlacement(giveMany(start(), 7)));
    expect({ level, why: why.key, times: times.length }).toEqual({ level: 'skill.sub_1d', why: 'placement.left', times: 2 });
  });

  it('without answers, has no time to show', () => {
    expect(summaryOf(leavePlacement(start()))).toMatchObject({
      level: 'skill.add_1d',
      why: { key: 'placement.noAnswers' },
      times: [],
    });
  });
});
