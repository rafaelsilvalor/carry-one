import type { SprintRules } from '../scenario/format';
import type { Question } from './question';
import { questionList } from './questionList';
import { createRandom } from './random';

/**
 * The endless list of a Sprint. The levels come in shuffled blocks, with each one once in a block,
 * so two levels are never more than one question apart: docs/adr/0024. Never the same question twice in a row.
 */
export function* sprintList({ levels }: SprintRules, seed: string): Generator<Question, never> {
  const random = createRandom(`levels:${seed}`);
  const lists = levels.map(({ skill }) => questionList(skill, seed));
  let last = '';
  for (;;) {
    const left = [...lists];
    while (left.length > 0) {
      const list = random.pick(left);
      left.splice(left.indexOf(list), 1);
      let question = list.next().value;
      // Two levels can share a question: 300 - 148 is both sub_borrow_round and sub_borrow_3d.
      while (JSON.stringify(question.prompt) === last) question = list.next().value;
      last = JSON.stringify(question.prompt);
      yield question;
    }
  }
}
