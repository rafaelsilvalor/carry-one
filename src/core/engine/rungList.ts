import type { ScenarioRules } from '../scenario/format';
import type { Question } from './question';
import { questionList } from './questionList';
import { createRandom } from './random';

/**
 * The endless list of one rung. It mixes the skills of the rung and never gives the same
 * question twice in a row. `rung` counts from 1 and enters the seed, so two rungs of the
 * same skill have different lists.
 */
export function* rungList(rules: ScenarioRules, rung: number, seed: string): Generator<Question, never> {
  const { skills } = rungAt(rules, rung);
  const rungSeed = `${rung}:${seed}`;
  const random = createRandom(`skills:${rungSeed}`);
  const lists = skills.map((skill) => questionList(skill, rungSeed));
  let last = '';
  for (;;) {
    const list = random.pick(lists);
    let question = list.next().value;
    // Two skills can share a question: 300 - 148 is both sub_borrow_round and sub_borrow_3d.
    while (JSON.stringify(question.prompt) === last) question = list.next().value;
    last = JSON.stringify(question.prompt);
    yield question;
  }
}

/** The rules of a rung. 1 is the first. */
export function rungAt({ rungs }: ScenarioRules, rung: number): ScenarioRules['rungs'][number] {
  const found = rungs[rung - 1];
  if (found === undefined) throw new Error(`The scenario has no rung ${rung}`);
  return found;
}
