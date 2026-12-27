import type { ClimbScenario } from '../scenario/loadScenario';
import type { Attempt } from '../telemetry/attempt';
import { gradeAnswer } from '../validators/gradeAnswer';
import { climbResult, type ClimbResult, type Outcome } from './climbResult';
import type { Question } from './question';
import { rungAt, rungList } from './rungList';
import { hitPoints } from './scoring';

/** What the person did. The caller measures the times, which must be finite and never negative. */
export type Answer = Pick<Attempt, 'typed' | 'latencyMs' | 'firstKeyMs' | 'inputSource'>;

export interface AnsweredInClimb {
  /** 1 is the first rung. */
  rung: number;
  question: Question;
  /** Zero in a mistake. */
  points: number;
  attempt: Attempt;
}

interface Progress {
  scenario: ClimbScenario;
  seed: string;
  /** Where the person is, or where the run ended. 1 is the first rung. */
  rung: number;
  /** Without the bonus, which only exists at the end. */
  points: number;
  /** Hits in a row up to now. */
  streak: number;
  answers: readonly AnsweredInClimb[];
}

export type ClimbInProgress = Progress & { state: 'playing'; question: Question };
export type EndedClimb = Progress & { state: 'ended'; result: ClimbResult };

/** A run of the Climb, as plain data. Every function here returns a new one and changes nothing. */
export type Climb = ClimbInProgress | EndedClimb;

export function startClimb(scenario: ClimbScenario, seed: string): Climb {
  return ask({ scenario, seed, rung: 1, points: 0, streak: 0, answers: [] });
}

/** Returns the same run when nothing was typed or when it has already ended. */
export function answer(run: Climb, { typed, latencyMs, firstKeyMs, inputSource }: Answer): Climb {
  if (run.state === 'ended') return run;
  const { scenario, seed, rung, question } = run;
  const grade = gradeAnswer(question, typed);
  if (grade === null) return run;

  const { points: rungPoints, refMs } = rungAt(scenario, rung);
  const streak = grade.isCorrect ? run.streak + 1 : 0;
  const points = grade.isCorrect ? hitPoints(scenario.scoring, { points: rungPoints, refMs, latencyMs, streak }) : 0;
  const attempt = { skillTag: question.skillTag, typed, latencyMs, firstKeyMs, inputSource, ...grade };
  const answers = [...run.answers, { rung, question, points, attempt }];
  const next: Progress = { scenario, seed, rung, points: run.points + points, streak, answers };

  const mistakes = answers.filter((given) => !given.attempt.isCorrect).length;
  if (mistakes >= scenario.end.mistakes) return end(next, 'mistakes');
  const hitsInRung = answers.filter((given) => given.rung === rung && given.attempt.isCorrect).length;
  if (hitsInRung < scenario.levelUp.hits) return ask(next);
  if (rung < scenario.rungs.length) return ask({ ...next, rung: rung + 1 });
  // With `atTop: false`, the last rung goes on until the mistakes run out.
  return scenario.end.atTop ? end(next, 'top') : ask(next);
}

/** Leaving in the middle ends the run, and it is not worth a record. */
export function leave(run: Climb): EndedClimb {
  if (run.state === 'ended') return run;
  const { scenario, seed, rung, points, streak, answers } = run;
  return end({ scenario, seed, rung, points, streak, answers }, 'left');
}

/** The list is drawn again from the seed, so the run holds no iterator: docs/adr/0008. */
function ask(progress: Progress): ClimbInProgress {
  const { scenario, seed, rung, answers } = progress;
  const list = rungList(scenario, rung, seed);
  for (const given of answers) if (given.rung === rung) list.next();
  return { ...progress, state: 'playing', question: list.next().value };
}

function end(progress: Progress, outcome: Outcome): EndedClimb {
  return { ...progress, state: 'ended', result: climbResult(progress, outcome) };
}
