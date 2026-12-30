import type { TrainingRules } from '../scenario/format';
import { isDirect, type TrainingAttempt } from '../telemetry/attempt';
import type { Question, SkillTag } from './question';
import { questionList } from './questionList';
import { createRandom } from './random';
import { dueReviews } from './reviews';
import { levelOf, type TrainingProgress } from './trainingProgress';

/** Why a question was chosen. */
export type MixPart = keyof TrainingRules['mix'];

export interface AskedInTraining {
  /** `weakPoint` is also the part of a question that took the place of a part with nothing to ask. */
  part: MixPart;
  question: Question;
}

/** What chooses the next question. Equal values always choose the same one. */
export interface QuestionContext {
  rules: TrainingRules;
  seed: string;
  today: number;
  progress: TrainingProgress;
  /** Every answer of this run, the oldest first. */
  answers: readonly (AskedInTraining & { attempt: TrainingAttempt })[];
}

/** Each question is drawn from its own number, and not from a list per level: docs/adr/0019. */
export function nextQuestion(context: QuestionContext): AskedInTraining {
  const { rules, seed, progress, answers } = context;
  const planned = plannedPart(rules.mix, seed, answers.length);
  const chosen = levelFor(planned, context);
  const part = chosen === null ? 'weakPoint' : planned;
  return { part, question: draw(chosen ?? progress.level, context) };
}

/** Deals the parts in shuffled blocks, so each block has exactly the shares of the scenario. */
function plannedPart(mix: TrainingRules['mix'], seed: string, answered: number): MixPart {
  const parts: readonly MixPart[] = ['weakPoint', 'recentMistakes', 'warmUp'];
  const left = parts.flatMap((part) => Array.from({ length: mix[part] }, () => part));
  const position = answered % left.length;
  const random = createRandom(`mix:${(answered - position) / left.length}:${seed}`);
  for (let dealt = 0; dealt < position; dealt += 1) left.splice(random.int(0, left.length - 1), 1);
  return random.pick(left);
}

/** `null` when the part has nothing to ask. */
function levelFor(part: MixPart, { rules, seed, today, progress, answers }: QuestionContext): SkillTag | null {
  switch (part) {
    case 'weakPoint':
      return progress.level;
    case 'recentMistakes': {
      // A mistake of the Climb can be in a level that this track does not have.
      const due = dueReviews(progress.reviews, today, rules.reviews).filter((tag) => rules.track.some(({ skill }) => skill === tag));
      // A hit with kept numbers does not pass a review, so its level lets the others go first.
      const hitsWithKept = (tag: SkillTag) =>
        answers.filter(({ part, attempt }) => part === 'recentMistakes' && attempt.skillTag === tag && attempt.isCorrect && !isDirect(attempt)).length;
      due.sort((a, b) => hitsWithKept(a) - hitsWithKept(b));
      return waitingToReturn(answers)[0] ?? due[0] ?? null;
    }
    case 'warmUp': {
      const passed = rules.track.slice(0, levelOf(rules, progress.level).index);
      return passed.length === 0 ? null : createRandom(`warm-up:${answers.length}:${seed}`).pick(passed).skill;
    }
  }
}

/**
 * The levels missed in this run, the oldest mistake first. A level leaves when a question of the
 * `recentMistakes` part is answered right. With any question, the current level would always leave at once.
 */
function waitingToReturn(answers: QuestionContext['answers']): SkillTag[] {
  let waiting: SkillTag[] = [];
  for (const { part, attempt } of answers) {
    const { skillTag, isCorrect } = attempt;
    if (isCorrect && part !== 'recentMistakes') continue;
    const wasWaiting = waiting.includes(skillTag);
    // Missed again somewhere else, a level keeps its place. Missed on its return, it goes to the end.
    if (!isCorrect && wasWaiting && part !== 'recentMistakes') continue;
    waiting = waiting.filter((tag) => tag !== skillTag);
    if (!isCorrect) waiting.push(skillTag);
  }
  return waiting;
}

/** Never the question just answered, nor one with the answer that the last mistake of the level showed: 8 × 7 is not a new 7 × 8. */
function draw(level: SkillTag, { seed, answers }: QuestionContext): Question {
  const previous = JSON.stringify(answers.at(-1)?.question.prompt);
  const missed = answers.findLast(({ attempt }) => attempt.skillTag === level && !attempt.isCorrect);
  const list = questionList(level, `${answers.length}:${seed}`);
  for (;;) {
    const question = list.next().value;
    const isRepeated = JSON.stringify(question.prompt) === previous;
    if (!isRepeated && question.answerSpec.value !== missed?.question.answerSpec.value) return question;
  }
}
