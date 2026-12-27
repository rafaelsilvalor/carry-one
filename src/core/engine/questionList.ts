import { additions } from './addition';
import { chains } from './chain';
import type { Operands } from './columns';
import { divisions } from './division';
import { multiplications } from './multiplication';
import { multiplicationTables } from './multiplicationTables';
import type { OperationPrompt, Question, SkillTag } from './question';
import { createRandom, type Random } from './random';
import { subtractions } from './subtraction';

type Draw<Drawn> = (random: Random) => Drawn;
type Content = Pick<Question, 'prompt' | 'answerSpec'>;

/** Each area brings its skills. One that does not show two numbers and a sign gives the whole `Content`. */
const draws: Record<SkillTag, Draw<Content>> = {
  ...operations(additions, 'add', (left, right) => left + right),
  ...operations(subtractions, 'subtract', (left, right) => left - right),
  ...operations(multiplicationTables, 'multiply', (left, right) => left * right),
  ...operations(multiplications, 'multiply', (left, right) => left * right),
  ...operations(divisions, 'divide', (left, right) => left / right),
  ...chains,
};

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
  let last = '';
  for (;;) {
    let next = draws[skillTag](random);
    while (JSON.stringify(next.prompt) === last) next = draws[skillTag](random);
    last = JSON.stringify(next.prompt);
    yield { skillTag, ...next };
  }
}

/** Turns the pairs of numbers of an area into questions with its operator. */
function operations<Skill extends SkillTag>(
  area: Record<Skill, Draw<Operands>>,
  operator: OperationPrompt['operator'],
  solve: (left: number, right: number) => number,
): Record<Skill, Draw<Content>> {
  const toContent =
    (draw: Draw<Operands>): Draw<Content> =>
    (random) => {
      const { left, right } = draw(random);
      return {
        prompt: { kind: 'operation', operator, left, right },
        answerSpec: { kind: 'exact_number', value: solve(left, right) },
      };
    };
  const entries = Object.entries<Draw<Operands>>(area).map(([skill, draw]) => [skill, toContent(draw)]);
  return Object.fromEntries(entries) as Record<Skill, Draw<Content>>;
}
