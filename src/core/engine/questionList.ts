import { additions, type AdditionSkill } from './addition';
import type { Question } from './question';
import { createRandom } from './random';

/** Raise it when the same seed starts giving other questions: records keep it. */
export const engineVersion = 1;

/**
 * An endless list of questions of one skill, never the same one twice in a row.
 * The same skill, seed and `engineVersion` give the same list.
 */
export function* questionList(skillTag: AdditionSkill, seed: string): Generator<Question, never> {
  const random = createRandom(`${skillTag}:${seed}`);
  let last = { left: 0, right: 0 };
  for (;;) {
    let next = last;
    while (next.left === last.left && next.right === last.right) next = additions[skillTag](random);
    last = next;
    yield {
      skillTag,
      prompt: { kind: 'operation', operator: 'add', ...next },
      answerSpec: { kind: 'exact_number', value: next.left + next.right },
    };
  }
}
