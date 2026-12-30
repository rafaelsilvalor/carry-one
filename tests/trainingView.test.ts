import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { leaveTraining, type EndedTraining, type Training } from '../src/core/engine/training';
import type { TrainingProgress } from '../src/core/engine/trainingProgress';
import { updateView, type RunView } from '../src/ui/run/runView';
import { loadTraining, openTraining, summaryOfTraining } from '../src/ui/training/trainingView';
import { at, ended, give, giveMany, playing, scenario, start, today, track } from './trainings';

const last = track.at(-1) as SkillTag;
const untilMove = (run: Training, isHit: (run: Training) => boolean, moves = run.moves.length + 1): Training => {
  let next = run;
  while (next.moves.length < moves) next = give(next, isHit(next));
  return next;
};
/** Only the questions of the level of the person are missed, so nothing else enters the queue. */
const missingItsLevel = (run: Training) => playing(run).question.skillTag !== run.progress.level;
const endOf = (run: Training, held: Partial<TrainingProgress> = {}, day = today) => {
  const over = leaveTraining(run);
  return summaryOfTraining(over, { ...over.progress, ...held }, day);
};

it('is read from the files of the game, and a refused file only takes the Training out', () => {
  expect(loadTraining([])).toBeUndefined();
  expect(loadTraining([{ id: 'training', run: 'training' }])).toBeUndefined();
});

describe('the moment of an answer', () => {
  function momentsUntilMove(isHit: boolean, level: SkillTag): string[] {
    let view: RunView<Training> = openTraining(scenario, { seed: 'seed-1', today, progress: at(level) });
    const moments: string[] = [];
    while (view.run.moves.length === 0) {
      if (view.phase === 'ended') throw new Error('The run has ended');
      if (view.phase === 'feedback') view = updateView(view, { type: 'feedbackOver', elapsedMs: 0 });
      if (view.phase !== 'question') throw new Error('No question');
      const right = isHit || view.run.question.skillTag !== level;
      for (const digit of String(view.run.question.answerSpec.value + (right ? 0 : 1))) view = updateView(view, { type: 'digit', digit, at: 0 });
      view = updateView(view, { type: 'confirm', at: 1000, elapsedMs: 1000, source: 'physical_keyboard' });
      if (view.phase === 'feedback') moments.push(view.moment);
    }
    return moments;
  }

  it('celebrates ten in a row and a new level, and nothing else', () => {
    const moments = momentsUntilMove(true, 'add_1d');
    expect(moments.at(-1)).toBe('rung');
    expect(moments.filter((moment) => moment === 'rung')).toHaveLength(1);
    expect(moments.indexOf('streak')).toBe(9);
    expect(moments.filter((moment) => moment === 'streak')).toHaveLength(1);
  });

  it('never celebrates a fall', () => {
    expect(momentsUntilMove(false, 'sub_1d')).not.toContain('rung');
  });

  it('does not celebrate a fall that a right answer completes', () => {
    // 19 answers with 12 right: one more hit still leaves 13, fewer than 14.
    const counting = Array.from({ length: 19 }, (_, i) => ({ isCorrect: i < 12, latencyMs: 1000 }));
    let view: RunView<Training> = openTraining(scenario, { seed: 'seed-1', today, progress: at('sub_1d', { counting }) });
    while (view.phase !== 'ended' && view.run.moves.length === 0) {
      if (view.phase === 'feedback') view = updateView(view, { type: 'feedbackOver', elapsedMs: 0 });
      if (view.phase !== 'question') throw new Error('No question');
      for (const digit of String(view.run.question.answerSpec.value)) view = updateView(view, { type: 'digit', digit, at: 0 });
      view = updateView(view, { type: 'confirm', at: 1000, elapsedMs: 1000, source: 'physical_keyboard' });
    }
    expect(view.run.moves).toEqual([{ direction: 'down', from: 'sub_1d', to: 'add_1d' }]);
    expect(view).toMatchObject({ phase: 'feedback', moment: 'hit' });
  });
});

describe('the end', () => {
  it('climbs and falls step by step, and says what each level needs', () => {
    const up = untilMove(start(at('sub_no_borrow_2d')), () => true, 2);
    const run = untilMove(up, missingItsLevel);
    const { path, title, name, ups, downs, still } = endOf(run);
    expect(path).toEqual([
      { level: 7, way: 'start' },
      { level: 8, way: 'up' },
      { level: 9, way: 'up' },
      { level: 8, way: 'down' },
    ]);
    expect(title).toEqual({ key: 'training.stoppedAt', values: { level: 8 } });
    expect(name).toBe('skill.mul_table_6_9');
    const mastered = { key: 'training.mastered', values: { hits: 18, window: 20 } };
    expect(ups).toEqual([
      { name: 'skill.sub_no_borrow_2d', text: mastered },
      { name: 'skill.mul_table_6_9', text: mastered },
    ]);
    expect(downs).toEqual([
      { name: 'skill.add_carry_2d', text: { key: 'training.fellToMastered', values: { hits: 14, window: 20, level: 8 } } },
    ]);
    expect(still).toBeNull();
  });

  it('does not call mastered a level that fell after it went up, nor the one below when it never was', () => {
    const up = untilMove(start(at('sub_1d')), () => true);
    const back = untilMove(up, missingItsLevel);
    const { ups, downs } = endOf(untilMove(back, missingItsLevel));
    expect(ups).toEqual([{ name: 'skill.sub_1d', text: { key: 'training.passed', values: { hits: 18, window: 20 } } }]);
    expect(downs.map(({ name, text }) => [name, text.key])).toEqual([
      ['skill.mul_table_2_5', 'training.fell'],
      ['skill.sub_1d', 'training.fell'],
    ]);
  });

  it('says once a level left twice, and that the person is already back', () => {
    const fallen = untilMove(start(at('sub_1d')), missingItsLevel);
    const { path, ups, downs } = endOf(untilMove(fallen, () => true));
    expect(path.map(({ level }) => level)).toEqual([2, 1, 2]);
    expect(ups.map(({ name }) => name)).toEqual(['skill.add_1d']);
    expect(downs).toEqual([{ name: 'skill.sub_1d', text: { key: 'training.fellAndBack', values: { hits: 14, window: 20, level: 1 } } }]);
    const again = untilMove(untilMove(untilMove(fallen, () => true), missingItsLevel), () => true);
    expect(endOf(again).downs).toHaveLength(1);
  });

  it('shows the level that holds, even when it is not the one of the run', () => {
    const run = giveMany(start(at('add_1d')), 3);
    expect(endOf(run, { level: 'add_carry_2d' })).toMatchObject({
      title: { key: 'training.youAreAt', values: { level: 9 } },
      name: 'skill.add_carry_2d',
    });
  });

  it('does not say that the level stayed when another tab changed it', () => {
    const run = giveMany(start(at('add_1d')), 3);
    expect(endOf(run, { level: 'add_carry_2d' }).still).toBeNull();
  });

  it('says how to go up when no level changed, with the time that holds', () => {
    const run = giveMany(start(at('add_1d')), 3);
    const { path, still } = endOf(run, { targetTimes: { add_1d: 3500 } });
    expect(path).toEqual([]);
    expect(still).toEqual({
      title: { key: 'training.noChange' },
      texts: [{ key: 'training.toRise', values: { hits: 18, window: 20, seconds: 3.5 } }],
    });
  });

  it('says how many questions had kept numbers, and nothing without them', () => {
    const run = giveMany(start(at('add_carry_2d')), 3);
    const counted = { key: 'training.kept', values: { count: 1 } };
    expect(endOf(run).facts).not.toContainEqual(expect.objectContaining({ key: 'training.kept' }));
    expect(endOf(give(run, true, { kept: [{ value: 70, tool: 'places' }] })).facts).toContainEqual(counted);
  });

  it('tells a run that was left from a whole one, and has little to say of an empty one', () => {
    const keysOf = (run: EndedTraining) => summaryOfTraining(run, run.progress, today).facts.map(({ key }) => key);
    const some = giveMany(start(at('add_1d')), 3);
    expect(keysOf(leaveTraining(some))).toEqual(['training.leftEarly', 'training.counts', 'training.pointsWithBonus', 'training.noRecord']);
    expect(keysOf(ended(give(some, false, { elapsedMs: 600_000 })))[0]).toBe('training.timeOver');
    const empty = endOf(start(at('add_1d')));
    expect(empty.facts).toEqual([{ key: 'training.noAnswers' }]);
    expect(empty.still?.texts).toEqual([]);
    expect(empty).toMatchObject({ reviews: [], otherReviews: 0, offer: null });
  });
});

describe('the reviews at the end', () => {
  const queued = (skillTag: SkillTag, passed: number, dueOn: number) => ({ skillTag, passed, hits: 0, dueOn });
  const withQueue = (...queue: ReturnType<typeof queued>[]) => at('add_no_carry_2d', { reviews: { queue, firm: [] } });

  it('say what was missed with the question, and count the ones that this run did not touch', () => {
    const run = give(start(withQueue(queued('mul_2d_2d', 0, today + 5))), false);
    const [{ question } = { question: null }] = run.answers;
    const { reviews, otherReviews } = endOf(run);
    expect(reviews).toEqual([
      {
        name: `skill.${question?.skillTag}`,
        when: { key: 'training.tomorrow' },
        why: { key: 'training.missed' },
        example: expect.objectContaining({ key: expect.stringMatching(/^prompt\./) }),
      },
    ]);
    expect(otherReviews).toBe(1);
    // Read after midnight, tomorrow has come.
    expect(endOf(run, {}, today + 1).reviews[0]?.when).toEqual({ key: 'training.nextTraining' });
  });

  it('say which review was passed and when the next one is, the next to come first', () => {
    const before = withQueue(queued('add_1d', 0, today), queued('sub_1d', 1, today), queued('mul_table_2_5', 3, today));
    const run = giveMany(start(before), 60);
    const { reviews, otherReviews } = endOf(run);
    expect(reviews.map(({ name, when, why }) => [name, when, why])).toEqual([
      ['skill.add_1d', { key: 'training.inDays', values: { days: 3 } }, { key: 'training.passedFirstReview' }],
      ['skill.sub_1d', { key: 'training.inDays', values: { days: 7 } }, { key: 'training.passedReview', values: { days: 3 } }],
      ['skill.mul_table_2_5', { key: 'training.firm' }, { key: 'training.passedLastReview' }],
    ]);
    expect(otherReviews).toBe(0);
  });

  it('leave out what another tab did', () => {
    const run = giveMany(start(withQueue(queued('mul_2d_2d', 0, today), queued('mul_near_base_2d', 3, today))), 1);
    const [touched] = run.answers.map(({ question }) => question.skillTag);
    expect(['mul_2d_2d', 'mul_near_base_2d']).not.toContain(touched);
    const elsewhere = { queue: [queued('mul_2d_2d', 1, today + 3)], firm: ['mul_near_base_2d'] as const };
    expect(endOf(run, { reviews: elsewhere })).toMatchObject({ reviews: [], otherReviews: 1 });
  });

  it('leave out a review that another tab passed, also when this run answered a part of it', () => {
    let run: Training = start(withQueue(queued('mul_2d_2d', 0, today)));
    while (!run.answers.some(({ question }) => question.skillTag === 'mul_2d_2d')) run = give(run, true);
    expect(endOf(run, { reviews: { queue: [queued('mul_2d_2d', 1, today + 3)], firm: [] } }).reviews).toEqual([]);
  });

  it('say how far a review that is still due has gone', () => {
    let run: Training = start(withQueue(queued('mul_2d_2d', 0, today)));
    while (!run.answers.some(({ question }) => question.skillTag === 'mul_2d_2d')) run = give(run, true);
    expect(endOf(run).reviews).toEqual([
      expect.objectContaining({ when: { key: 'training.nextTraining' }, why: { key: 'training.reviewStarted', values: { hits: 1, needed: 3 } } }),
    ]);
  });
});

describe('the offer of a shorter time', () => {
  const mastering = giveMany(start(at(last)), 60);

  it('comes with the last level mastered', () => {
    const { offer, still } = endOf(mastering);
    expect(offer).toEqual({ level: last, targetTime: 22_500 });
    expect(still?.texts).toEqual([{ key: 'training.lastMastered' }]);
  });

  it('does not come when the time that holds is already that short', () => {
    expect(endOf(mastering, { targetTimes: { [last]: 22_500 } }).offer).toBeNull();
  });

  it('does not come from another level, nor from the last one while it is not mastered', () => {
    expect(endOf(untilMove(start(at('chain_3step')), () => true)).offer).toBeNull();
    const few = endOf(giveMany(start(at(last)), 5));
    expect(few.offer).toBeNull();
    expect(few.still?.texts[0]?.key).toBe('training.toMasterLast');
  });
});
