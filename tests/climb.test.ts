import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import { leave, startClimb, type Climb } from '../src/core/engine/climb';
import type { SkillTag } from '../src/core/engine/question';
import { engineVersion } from '../src/core/engine/questionList';
import { createRandom } from '../src/core/engine/random';
import { hit, miss, play, shown, type } from './climbs';
import { asOperation, seeds } from './samples';
import { load, withValue } from './scenarios';

const scenario = load([climbAddSub]);
const patient = load([withValue(climbAddSub, ['end', 'mistakes'], 12)]);

/** What each rung showed, in order, as text. */
function questionsByRung(run: Climb): string[][] {
  return run.scenario.rungs.map((_, i) =>
    run.answers
      .filter(({ rung }) => rung === i + 1)
      .map(({ question }) => asOperation(question))
      .map(({ prompt }) => `${prompt.left} ${prompt.operator === 'add' ? '+' : '-'} ${prompt.right}`),
  );
}

describe('climbing', () => {
  it('starts at rung 1 with a question of that rung', () => {
    const run = startClimb(scenario, 'ana');
    expect(run).toMatchObject({ state: 'playing', rung: 1, points: 0, streak: 0, answers: [] });
    expect(shown(run).skillTag).toBe('add_1d');
  });

  it('goes up at the 5th hit in the rung, in a row or not', () => {
    let run = startClimb(scenario, 'ana');
    for (const step of [hit, hit, miss, hit, miss, hit]) run = step(run);
    expect(run.rung).toBe(1);
    run = hit(run);
    expect(run.rung).toBe(2);
    expect(shown(run).skillTag).toBe('sub_1d');
    for (let i = 0; i < 4; i += 1) run = hit(run);
    expect(run.rung).toBe(2);
    expect(hit(run).rung).toBe(3);
  });

  it('reaches the top after 5 hits in each of the 8 rungs', () => {
    const run = play(scenario, 'ana', () => true);
    expect(run).toMatchObject({ state: 'ended', rung: 8, result: { outcome: 'top', hits: 40, mistakes: 0 } });
    expect(questionsByRung(run).map((list) => list.length)).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
  });

  it('ends at the 3rd mistake, in a row or not', () => {
    const run = play(scenario, 'ana', (answered) => ![1, 6, 8].includes(answered));
    expect(run).toMatchObject({ state: 'ended', rung: 2, result: { outcome: 'mistakes', hits: 6, mistakes: 3 } });
  });

  it('counts the streak across rungs, and a mistake zeroes it', () => {
    let run = startClimb(scenario, 'ana');
    for (let i = 0; i < 6; i += 1) run = hit(run);
    expect(run.streak).toBe(6);
    run = miss(run);
    expect(run.streak).toBe(0);
    expect(hit(run).streak).toBe(1);
  });

  it('takes the numbers from the scenario', () => {
    const short = load([
      withValue(withValue(climbAddSub, ['levelUp', 'hits'], 2), ['end', 'mistakes'], 1),
    ]);
    expect(play(short, 'ana', () => true).answers).toHaveLength(16);
    expect(play(short, 'ana', (answered) => answered < 3)).toMatchObject({ rung: 2, result: { mistakes: 1 } });
  });

  it('stays on the last rung until the mistakes run out when the top does not end the run', () => {
    const endless = load([withValue(climbAddSub, ['end', 'atTop'], false)]);
    const run = play(endless, 'ana', (answered) => answered < 60);
    expect(run).toMatchObject({ rung: 8, result: { outcome: 'mistakes', hits: 60, mistakes: 3 } });
  });

  it.each(['', '   '])('ignores an empty answer: "%s"', (typed) => {
    const run = hit(startClimb(scenario, 'ana'));
    expect(type(run, typed)).toBe(run);
  });

  it('keeps each answer as an attempt, with its question and points', () => {
    const start = startClimb(scenario, 'ana');
    const question = shown(start);
    const typed = `0${question.answerSpec.value}`;
    const run = type(start, typed, { latencyMs: 1500, firstKeyMs: 700, inputSource: 'on_screen_keypad' });
    const attempt = { skillTag: 'add_1d', typed, latencyMs: 1500, firstKeyMs: 700, inputSource: 'on_screen_keypad' };
    expect(run.answers).toEqual([
      { rung: 1, question, points: 30, attempt: { ...attempt, isCorrect: true, errorType: null } },
    ]);
    expect(miss(run).answers[1]).toMatchObject({ points: 0, attempt: { isCorrect: false, errorType: 'off_by_one' } });
  });

  it('leaving ends the run where it was', () => {
    const run = hit(startClimb(scenario, 'ana'));
    const left = leave(run);
    expect(left).toMatchObject({ state: 'ended', rung: 1, points: run.points, result: { outcome: 'left', hits: 1 } });
  });

  it('changes nothing after the end', () => {
    const top = play(scenario, 'ana', () => true);
    expect(type(top, '1')).toBe(top);
    expect(leave(top)).toBe(top);
  });

  it('is plain data, and an answer never changes the run it came from', () => {
    const before = hit(startClimb(scenario, 'ana'));
    const copy = structuredClone(before);
    const after = miss(before);
    expect(before).toEqual(copy);
    const restored = JSON.parse(JSON.stringify(after)) as Climb;
    expect(restored).toEqual(after);
    expect(hit(restored)).toEqual(hit(after));
  });
});

describe('the questions of a rung', () => {
  it('are the same, in the same order, for two people with different mistakes', () => {
    let different = 0;
    for (const seed of seeds) {
      const [ana, bia] = ['ana', 'bia'].map((name) => {
        const luck = createRandom(`${name} ${seed}`);
        return questionsByRung(play(patient, seed, () => luck.int(1, 100) <= 85));
      });
      for (const [i, list] of (ana ?? []).entries()) {
        const other = bia?.[i] ?? [];
        const both = Math.min(list.length, other.length);
        expect(list.slice(0, both), `${seed}, rung ${i + 1}`).toEqual(other.slice(0, both));
        if (both > 0 && list.length !== other.length) different += 1;
      }
    }
    // Otherwise the two would have played alike and proved nothing.
    expect(different).toBeGreaterThan(500);
  });

  it('never repeat one right after itself, even when two levels share it', () => {
    // 13 - 7 belongs to both levels.
    const skills: SkillTag[] = ['sub_1d', 'sub_2d_1d'];
    const shared = load([
      withValue(withValue(climbAddSub, ['rungs'], [{ skills, points: 1, refMs: 1000 }]), ['levelUp', 'hits'], 100),
    ]);
    for (const seed of seeds) {
      const [list = []] = questionsByRung(play(shared, seed, () => true));
      expect(list.filter((question, i) => question === list[i - 1]), seed).toEqual([]);
    }
  });

  it('mix every level of the rung', () => {
    for (const [i, { skills }] of scenario.rungs.entries()) {
      const drawn = seeds.slice(0, 30).flatMap((seed) =>
        play(scenario, seed, () => true)
          .answers.filter(({ rung }) => rung === i + 1)
          .map(({ question }) => question.skillTag),
      );
      expect(new Set(drawn)).toEqual(new Set(skills));
    }
  });

  it('differ between two rungs of the same level, and between seeds', () => {
    const rung = { skills: ['add_carry_3d'], points: 1, refMs: 1000 };
    const twins = load([withValue(climbAddSub, ['rungs'], [rung, rung])]);
    const [first, second] = questionsByRung(play(twins, 'ana', () => true));
    expect(first).not.toEqual(second);
    expect(questionsByRung(play(twins, 'bia', () => true))[0]).not.toEqual(first);
  });

  // Records keep the engine version. If this list changes, raise `engineVersion` and update both.
  it('are these in engine version 1', () => {
    expect(engineVersion).toBe(1);
    const lists = questionsByRung(play(scenario, 'carry-one', () => true));
    expect(lists.map((list) => list.join(', '))).toEqual([
      '8 + 6, 7 + 3, 9 + 7, 6 + 5, 4 + 2',
      '11 - 2, 15 - 9, 12 - 3, 13 - 5, 9 - 5',
      '70 + 14, 44 + 22, 20 + 79, 68 + 7, 12 + 61',
      '18 - 8, 73 - 2, 92 - 1, 48 - 9, 62 - 6',
      '334 + 130, 232 + 711, 20 + 86, 207 + 142, 621 + 310',
      '55 - 29, 61 - 55, 958 - 423, 62 - 26, 92 - 67',
      '642 + 733, 380 + 801, 256 + 106, 600 + 496, 197 + 779',
      '938 - 684, 687 - 239, 900 - 136, 400 - 365, 734 - 478',
    ]);
  });
});
