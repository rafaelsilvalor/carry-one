import { additions } from './addition';
import type { Question, SkillTag } from './question';
import { createRandom } from './random';
import { subtractions } from './subtraction';

const draws = { ...additions, ...subtractions };

/** Every skill the engine can draw. */
export const skillTags = Object.keys(draws) as SkillTag[];

/** Raise it when the same seed starts giving other questions: records keep it. */
export const engineVersion = 1;

/**
 * An endless list of questions of one skill, never the same one twice in a row.
 * The same skill, seed and `engineVersion` give the same list.
 */
export function* questionList(skillTag: SkillTag, seed: string): Generator<Question, never> {
  const random = createRandom(`${skillTag}:${seed}`);
  const isSum = skillTag in additions;
  let last = { left: 0, right: 0 };
  for (;;) {
    let next = last;
    while (next.left === last.left && next.right === last.right) next = draws[skillTag](random);
    last = next;
    yield {
      skillTag,
      prompt: { kind: 'operation', operator: isSum ? 'add' : 'subtract', ...next },
      answerSpec: { kind: 'exact_number', value: isSum ? next.left + next.right : next.left - next.right },
    };
  }
}
