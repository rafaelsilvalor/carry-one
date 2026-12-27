import type { OperationPrompt, Question, SkillTag } from '../src/core/engine/question';
import { questionList } from '../src/core/engine/questionList';

/** The seed is the whole input, so each property runs over hundreds of them. */
export const seeds = Array.from({ length: 300 }, (_, i) => `seed-${i}`);

/** A question that shows two numbers and a sign. */
export type OperationQuestion = Question & { prompt: OperationPrompt };

export function takeAny(count: number, list: Iterator<Question, never>): Question[] {
  return Array.from({ length: count }, () => list.next().value);
}

/** For the levels that show two numbers and a sign. The others need `takeAny`. */
export function take(count: number, list: Iterator<Question, never>): OperationQuestion[] {
  return takeAny(count, list).map(asOperation);
}

/** The questions of a skill over every seed. */
export function sampleAny(skill: SkillTag): Question[] {
  return seeds.flatMap((seed) => takeAny(10, questionList(skill, seed)));
}

/** As `take`, over every seed. */
export function sample(skill: SkillTag): OperationQuestion[] {
  return sampleAny(skill).map(asOperation);
}

export function asOperation(question: Question): OperationQuestion {
  const { prompt } = question;
  if (prompt.kind !== 'operation') throw new Error(`Not two numbers and a sign: ${prompt.kind}`);
  return { ...question, prompt };
}
