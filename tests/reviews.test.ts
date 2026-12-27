import { describe, expect, it } from 'vitest';
import type { SkillTag } from '../src/core/engine/question';
import { createRandom } from '../src/core/engine/random';
import { dueReviews as dueWith, noReviews, recordAnswer, type ReviewRules, type Reviews } from '../src/core/engine/reviews';
import { seeds } from './samples';

const rules: ReviewRules = { intervals: [1, 3, 7, 14], hits: 3 };
const skill: SkillTag = 'add_carry_2d';

const dueReviews = (reviews: Reviews, today: number) => dueWith(reviews, today, rules);

interface Moment {
  today: number;
  inTraining?: boolean;
  skillTag?: SkillTag;
}

function miss(reviews: Reviews, { today, inTraining = true, skillTag = skill }: Moment): Reviews {
  return recordAnswer(reviews, { skillTag, isCorrect: false }, { today, inTraining, rules });
}

function hit(reviews: Reviews, { today, inTraining = true, skillTag = skill }: Moment, times = 1): Reviews {
  let next = reviews;
  for (let i = 0; i < times; i += 1) {
    next = recordAnswer(next, { skillTag, isCorrect: true }, { today, inTraining, rules });
  }
  return next;
}

/** The first day the level is due, looking a month ahead. */
function nextDay(reviews: Reviews, from: number): number | undefined {
  return Array.from({ length: 31 }, (_, i) => from + i).find((day) => dueReviews(reviews, day).includes(skill));
}

/** Passes one review on each day. */
function passOn(reviews: Reviews, days: readonly number[]): Reviews {
  return days.reduce((current, today) => hit(current, { today }, 3), reviews);
}

const missedOnDay10 = miss(noReviews, { today: 10 });

describe('a mistake', () => {
  it.each([
    ['the Training', true],
    ['any other run', false],
  ])('in %s brings the level back the next day', (_name, inTraining) => {
    const reviews = miss(noReviews, { today: 10, inTraining });
    expect(dueReviews(reviews, 10)).toEqual([]);
    expect(dueReviews(reviews, 11)).toEqual([skill]);
  });

  it('counts once per level, however many there are in the day', () => {
    let reviews = noReviews;
    for (const skillTag of [skill, 'sub_1d', skill, skill] as const) reviews = miss(reviews, { today: 10, skillTag });
    expect(reviews.queue).toHaveLength(2);
    expect(dueReviews(reviews, 11).toSorted()).toEqual([skill, 'sub_1d']);
  });

  it.each([
    ['on the day of a review, after two hits', [11], 14, 2],
    ['before the review is due', [11, 14], 16, 0],
  ])('%s sends the level back to the 1-day interval', (_name, passed, today, hits) => {
    const reviews = miss(hit(passOn(missedOnDay10, passed), { today }, hits), { today });
    expect(nextDay(reviews, today)).toBe(today + 1);
    // The hits before the mistake are gone, and so are the intervals already passed.
    expect(nextDay(hit(reviews, { today: today + 1 }, 2), today + 1)).toBe(today + 1);
    expect(nextDay(hit(reviews, { today: today + 1 }, 3), today + 1)).toBe(today + 4);
  });
});

describe('a review', () => {
  it('of 1 day passed on day 11 comes back on day 14', () => {
    expect(nextDay(passOn(missedOnDay10, [11]), 11)).toBe(14);
  });

  it('comes back after 1, 3, 7 and 14 days', () => {
    expect(nextDay(missedOnDay10, 10)).toBe(11);
    expect(nextDay(passOn(missedOnDay10, [11]), 11)).toBe(14);
    expect(nextDay(passOn(missedOnDay10, [11, 14]), 14)).toBe(21);
    expect(nextDay(passOn(missedOnDay10, [11, 14, 21]), 21)).toBe(35);
  });

  it('done late counts the next interval from the day it was done', () => {
    expect(nextDay(passOn(missedOnDay10, [20]), 20)).toBe(23);
  });

  it('needs three hits, which may fall on different days', () => {
    const two = hit(missedOnDay10, { today: 11 }, 2);
    expect(dueReviews(two, 11)).toEqual([skill]);
    expect(nextDay(hit(two, { today: 12 }), 12)).toBe(15);
  });

  it('takes the intervals and the hits from the rules', () => {
    const short: ReviewRules = { intervals: [2, 5], hits: 1 };
    const at = (today: number) => ({ today, inTraining: true, rules: short });
    const missed = recordAnswer(noReviews, { skillTag: skill, isCorrect: false }, at(10));
    expect(nextDay(missed, 10)).toBe(12);
    const passed = recordAnswer(missed, { skillTag: skill, isCorrect: true }, at(12));
    expect(nextDay(passed, 12)).toBe(17);
    expect(recordAnswer(passed, { skillTag: skill, isCorrect: true }, at(17))).toEqual({ queue: [], firm: [skill] });
  });

  it.each([
    ['before the day', { today: 10 }],
    ['outside the Training', { today: 11, inTraining: false }],
    ['of another level', { today: 11, skillTag: 'sub_1d' as const }],
  ])('ignores hits %s', (_name, moment) => {
    expect(hit(missedOnDay10, moment, 5)).toBe(missedOnDay10);
  });

  it('shows the longest overdue first', () => {
    let reviews = miss(missedOnDay10, { today: 5, skillTag: 'sub_1d' });
    reviews = miss(reviews, { today: 7, skillTag: 'add_1d' });
    expect(dueReviews(reviews, 11)).toEqual(['sub_1d', 'add_1d', skill]);
  });

  it('puts first, on a tie, the level whose review changed longest ago', () => {
    const reviews = miss(missedOnDay10, { today: 10, skillTag: 'sub_1d' });
    expect(dueReviews(reviews, 11)).toEqual([skill, 'sub_1d']);
    expect(dueReviews(hit(reviews, { today: 11 }), 11)).toEqual(['sub_1d', skill]);
  });
});

describe('the last review', () => {
  const firm = passOn(missedOnDay10, [11, 14, 21, 35]);

  it('takes the level out of the queue and makes it firm', () => {
    expect(passOn(missedOnDay10, [11, 14, 21]).firm).toEqual([]);
    expect(firm).toEqual({ queue: [], firm: [skill] });
  });

  it('is undone by a new mistake, which starts over', () => {
    const reviews = miss(firm, { today: 40 });
    expect(reviews.firm).toEqual([]);
    expect(nextDay(reviews, 40)).toBe(41);
    expect(passOn(reviews, [41, 44, 51, 65]).firm).toEqual([skill]);
  });
});

describe('a review marked while the clock was a year ahead', () => {
  const misdated = miss(noReviews, { today: 10 + 365 });

  it('is due at once, and three hits give it a normal date', () => {
    expect(dueReviews(misdated, 11)).toEqual([skill]);
    expect(hit(misdated, { today: 11 }, 3).queue).toEqual([{ skillTag: skill, passed: 1, hits: 0, dueOn: 14 }]);
    expect(dueReviews(hit(misdated, { today: 11 }, 3), 11)).toEqual([]);
  });

  it('comes before the others, however overdue, so a long queue does not hide it', () => {
    const reviews = miss(miss(misdated, { today: 1, skillTag: 'sub_1d' }), { today: 400, skillTag: 'add_1d' });
    expect(dueReviews(reviews, 11)).toEqual([skill, 'add_1d', 'sub_1d']);
  });

  it('is told from a far but possible one by the longest interval of the rules, and two days for travel', () => {
    const at = (dueOn: number): Reviews => ({ queue: [{ skillTag: skill, passed: 3, hits: 0, dueOn }], firm: [] });
    expect(dueReviews(at(100 + 16), 100)).toEqual([]);
    expect(dueReviews(at(100 + 17), 100)).toEqual([skill]);
    const long: ReviewRules = { intervals: [1, 60, 30], hits: 3 };
    expect(dueWith(at(100 + 62), 100, long)).toEqual([]);
    expect(dueWith(at(100 + 63), 100, long)).toEqual([skill]);
  });
});

/** The rules as they were before impossible dates were looked at. */
const plain = {
  record(reviews: Reviews, { skillTag, isCorrect }: { skillTag: SkillTag; isCorrect: boolean }, today: number, inTraining: boolean): Reviews {
    const queue = reviews.queue.filter((review) => review.skillTag !== skillTag);
    const firm = reviews.firm.filter((tag) => tag !== skillTag);
    if (!isCorrect) return { queue: [...queue, { skillTag, passed: 0, hits: 0, dueOn: today + 1 }], firm };
    const review = reviews.queue.find((queued) => queued.skillTag === skillTag);
    if (!inTraining || review === undefined || review.dueOn > today) return reviews;
    if (review.hits < 2) return { queue: [...queue, { ...review, hits: review.hits + 1 }], firm };
    const interval = [3, 7, 14][review.passed];
    if (interval === undefined) return { queue, firm: [...firm, skillTag] };
    return { queue: [...queue, { skillTag, passed: review.passed + 1, hits: 0, dueOn: today + interval }], firm };
  },
  due: ({ queue }: Reviews, today: number) =>
    queue.filter(({ dueOn }) => dueOn <= today).toSorted((a, b) => a.dueOn - b.dueOn).map(({ skillTag }) => skillTag),
};

it('never changes a normal review, not even for who travels across the date line', () => {
  const levels: SkillTag[] = [skill, 'sub_1d', 'add_1d', 'mul_2d_1d'];
  let longest = 0;
  for (const seed of seeds) {
    const random = createRandom(`steady:${seed}`);
    let [now, before] = [noReviews, noReviews];
    let home = 100;
    for (let i = 0; i < 300; i += 1) {
      home += random.pick([0, 0, 0, 0, 0, 1, 1, 7, 40]);
      const today = home - random.pick([0, 0, 0, 1, 2]);
      const answer = { skillTag: random.pick(levels), isCorrect: random.int(1, 30) > 1 };
      const inTraining = random.int(1, 6) > 1;
      now = recordAnswer(now, answer, { today, inTraining, rules });
      before = plain.record(before, answer, today, inTraining);
      expect(now, seed).toEqual(before);
      expect(dueReviews(now, today), seed).toEqual(plain.due(before, today));
      longest = Math.max(longest, ...now.queue.map(({ dueOn }) => dueOn - today));
    }
  }
  // Or the histories would never come near the limit.
  expect(longest).toBeGreaterThanOrEqual(14);
});

describe('any history', () => {
  const skills = ['add_1d', 'sub_1d', skill] as const;

  /** Up to 200 answers over some weeks: mostly right, or no level would ever get far. */
  function history(seed: string) {
    const random = createRandom(seed);
    let today = 100;
    return Array.from({ length: 200 }, () => {
      today += random.pick([0, 0, 0, 0, 1, 3, 8]);
      const answer = { skillTag: random.pick(skills), isCorrect: random.int(1, 20) > 1 };
      return { answer, moment: { today, inTraining: random.int(1, 5) > 1, rules } };
    });
  }

  it('keeps each level in one place, leaves the others alone and restarts at each mistake', () => {
    let becameFirm = 0;
    for (const seed of seeds) {
      let reviews = noReviews;
      for (const { answer, moment } of history(seed)) {
        const before = reviews;
        const copy = structuredClone(before);
        reviews = recordAnswer(before, answer, moment);
        expect(before).toEqual(copy);

        const places = [...reviews.queue.map(({ skillTag }) => skillTag), ...reviews.firm];
        expect(new Set(places).size).toBe(places.length);

        const others = ({ queue, firm }: Reviews) => [
          queue.filter(({ skillTag }) => skillTag !== answer.skillTag),
          firm.filter((skillTag) => skillTag !== answer.skillTag),
        ];
        expect(others(reviews)).toEqual(others(before));

        const queued = reviews.queue.filter(({ skillTag }) => skillTag === answer.skillTag);
        // Whatever came before, a mistake leaves the level as if it were the first one.
        if (!answer.isCorrect) expect(queued).toEqual(recordAnswer(noReviews, answer, moment).queue);
        if (reviews.firm.length > before.firm.length) becameFirm += 1;
      }
    }
    // Or the histories would never reach the end of the queue.
    expect(becameFirm).toBeGreaterThan(100);
  });

  it('is firm only after 12 hits on due days, with the intervals in between, however late', () => {
    for (const seed of seeds) {
      const random = createRandom(seed);
      let today = 100;
      let reviews = miss(noReviews, { today });
      for (const interval of [1, 3, 7, 14]) {
        expect(reviews.firm).toEqual([]);
        expect(dueReviews(reviews, today + interval - 1)).toEqual([]);
        expect(dueReviews(reviews, today + interval)).toEqual([skill]);
        today += interval;
        for (let i = 0; i < 3; i += 1) {
          expect(dueReviews(reviews, today)).toEqual([skill]);
          today += random.int(0, 4);
          reviews = hit(reviews, { today });
        }
      }
      expect(reviews).toEqual({ queue: [], firm: [skill] });
    }
  });
});
