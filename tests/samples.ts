import type { Question, SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';

/** The seed is the whole input, so each property runs over hundreds of them. */
export const seeds = Array.from({ length: 300 }, (_, i) => `seed-${i}`);

export function take(count: number, list: Iterator<Question, never>): Question[] {
  return Array.from({ length: count }, () => list.next().value);
}

/** The questions of a skill over every seed. */
export function sample(skill: SkillTag): Question[] {
  return seeds.flatMap((seed) => take(10, questionList(skill, seed)));
}
