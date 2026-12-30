import type { RulesVersion } from '../scenario/fingerprint';
import type { SprintRules } from '../scenario/format';
import type { SprintScenario } from '../scenario/loadScenario';
import type { Attempt } from '../telemetry/attempt';
import { gradeAnswer } from '../validators/gradeAnswer';
import type { Answer } from './climb';
import type { Question, SkillTag } from './question';
import { engineVersion } from './questionList';
import { runStats, weakPoint, type RunStats } from './runStats';
import { hitPoints } from './scoring';
import { sprintList } from './sprintList';

export interface SprintAnswer extends Answer {
  /**
   * From the first question appearing to this answer, finite and never negative. Nothing is left
   * out of it: neither the feedback nor the time the page was hidden.
   */
  elapsedMs: number;
}

export interface AnsweredInSprint {
  question: Question;
  /** Zero in a mistake. */
  points: number;
  attempt: Attempt;
}

interface Progress {
  scenario: SprintScenario;
  seed: string;
  /** Without the bonus, which only exists at the end. */
  points: number;
  /** Hits in a row up to now. */
  streak: number;
  answers: readonly AnsweredInSprint[];
}

/** `time` is the whole duration, `left` is leaving before it. */
export type SprintOutcome = 'time' | 'left';

/** The end of a run. It has no date: whoever stores it adds one. */
export interface SprintResult extends RunStats {
  /** With `engineVersion`, says whether two records can be compared. */
  scenario: RulesVersion;
  engineVersion: number;
  /** Which questions the run had. Each new run has another. */
  seed: string;
  outcome: SprintOutcome;
  countsForRecord: boolean;
  weakPoint: SkillTag | null;
}

export type SprintInProgress = Progress & { state: 'playing'; question: Question };
export type EndedSprint = Progress & { state: 'ended'; result: SprintResult };

/** A run of the Sprint, as plain data. Every function here returns a new one and changes nothing. */
export type Sprint = SprintInProgress | EndedSprint;

export function startSprint(scenario: SprintScenario, seed: string): SprintInProgress {
  return ask({ scenario, seed, points: 0, streak: 0, answers: [] });
}

/**
 * An answer at the last instant still counts. A later one only ends the run, whatever was typed.
 * Returns the same run when nothing was typed in time or when it has already ended.
 */
export function answerSprint(run: Sprint, given: SprintAnswer): Sprint {
  if (run.state === 'ended') return run;
  const { scenario, seed, question } = run;
  const { typed, latencyMs, firstKeyMs, inputSource, elapsedMs } = given;
  if (elapsedMs > scenario.durationMs) return leaveSprint(run, elapsedMs);
  const grade = gradeAnswer(question, typed);
  if (grade === null) return run;

  const { points: levelPoints, refMs } = levelIn(scenario, question.skillTag);
  const streak = grade.isCorrect ? run.streak + 1 : 0;
  const points = grade.isCorrect ? hitPoints(scenario.scoring, { points: levelPoints, refMs, latencyMs, streak }) : 0;
  const attempt = { skillTag: question.skillTag, typed, latencyMs, firstKeyMs, inputSource, ...grade };
  const answers = [...run.answers, { question, points, attempt }];
  const next: Progress = { scenario, seed, points: run.points + points, streak, answers };
  return elapsedMs === scenario.durationMs ? end(next, 'time') : ask(next);
}

/**
 * Ends the run, without the question that was still open. Call it when the time is over: from then
 * on the run is whole. Before that, it is leaving in the middle. `elapsedMs` is as in `SprintAnswer`.
 */
export function leaveSprint(run: Sprint, elapsedMs: number): EndedSprint {
  if (run.state === 'ended') return run;
  const { scenario, seed, points, streak, answers } = run;
  return end({ scenario, seed, points, streak, answers }, elapsedMs >= scenario.durationMs ? 'time' : 'left');
}

/** The list is drawn again from the seed, so the run holds no iterator: docs/adr/0008. */
function ask(progress: Progress): SprintInProgress {
  const list = sprintList(progress.scenario, progress.seed);
  for (let answered = 0; answered < progress.answers.length; answered += 1) list.next();
  return { ...progress, state: 'playing', question: list.next().value };
}

function end(progress: Progress, outcome: SprintOutcome): EndedSprint {
  const { scenario, seed, points, answers } = progress;
  const { id, version, fingerprint, scoring, answersForBonus } = scenario;
  // Without this, one quick right answer would have the bonus of a perfect run.
  const accuracy = answers.length >= answersForBonus ? scoring.accuracy : [];
  const result: SprintResult = {
    scenario: { id, version, fingerprint },
    engineVersion,
    seed,
    outcome,
    countsForRecord: outcome === 'time',
    ...runStats({ ...scoring, accuracy }, points, answers),
    weakPoint: weakPoint(answers, ({ question }) => levelIn(scenario, question.skillTag).refMs),
  };
  return { ...progress, state: 'ended', result };
}

function levelIn({ levels }: SprintRules, skill: SkillTag): SprintRules['levels'][number] {
  const found = levels.find((level) => level.skill === skill);
  if (found === undefined) throw new Error(`The Sprint has no level ${skill}`);
  return found;
}
