import type { RulesVersion } from '../scenario/fingerprint';
import type { TrainingScenario } from '../scenario/loadScenario';
import type { KeptNumber, TrainingAttempt } from '../telemetry/attempt';
import { gradeAnswer } from '../validators/gradeAnswer';
import type { Answer } from './climb';
import type { Question } from './question';
import { engineVersion } from './questionList';
import { runStats, type RunStats } from './runStats';
import { hitPoints } from './scoring';
import {
  levelOf,
  recordInTraining,
  type LevelMove,
  type TargetTimeOffer,
  type TrainingProgress,
} from './trainingProgress';
import { nextQuestion, type AskedInTraining, type MixPart } from './trainingQuestion';

export interface TrainingAnswer extends Answer {
  /**
   * How long the run has lasted when the answer is given, finite and never negative. The caller
   * decides what to leave out, such as the time the page was hidden.
   */
  elapsedMs: number;
  /** As in `TrainingAttempt`. Empty is the same as missing. */
  kept?: readonly KeptNumber[] | undefined;
}

export interface AnsweredInTraining extends AskedInTraining {
  /** Zero in a mistake. */
  points: number;
  attempt: TrainingAttempt;
}

export interface TrainingStart {
  /** Each run needs another one. */
  seed: string;
  /** Counted as in `Reviews`. The whole run belongs to the day it started. */
  today: number;
  progress: TrainingProgress;
}

interface Common extends TrainingStart {
  scenario: TrainingScenario;
  /** The progress before the first answer. */
  startedFrom: TrainingProgress;
  /** Already with every answer of this run, so it is what to store, even in the middle. */
  progress: TrainingProgress;
  /** Without the bonus, which only exists at the end. */
  points: number;
  /** Hits in a row up to now. */
  streak: number;
  answers: readonly AnsweredInTraining[];
  /** In the order they happened. */
  moves: readonly LevelMove[];
}

/** `time` is the whole duration, `left` is leaving before it. */
export type TrainingOutcome = 'time' | 'left';

export interface TrainingResult extends RunStats {
  scenario: RulesVersion;
  engineVersion: number;
  seed: string;
  outcome: TrainingOutcome;
  /** The questions depend on the person, so no two runs compare. */
  countsForRecord: false;
  /** At most one, for the last level of the track: measured in this run and still mastered. For `acceptOffer`. */
  offers: readonly TargetTimeOffer[];
}

export type TrainingInProgress = Common & {
  state: 'playing';
  /** Why this question was chosen. */
  part: MixPart;
  question: Question;
  /** The offers so far, to show only at the end. */
  offers: readonly TargetTimeOffer[];
};
export type EndedTraining = Common & { state: 'ended'; result: TrainingResult };

/** A run of the Training, as plain data. Every function here returns a new one and changes nothing. */
export type Training = TrainingInProgress | EndedTraining;

/** Throws when the track does not have the level of the person, as after a change of track. */
export function startTraining(scenario: TrainingScenario, { seed, today, progress }: TrainingStart): TrainingInProgress {
  levelOf(scenario, progress.level);
  return ask({ scenario, seed, today, startedFrom: progress, progress, points: 0, streak: 0, answers: [], moves: [] }, []);
}

/**
 * Returns the same run when nothing was typed or when it has already ended. The first answer at or
 * after the duration still counts, and is the last one: docs/adr/0019.
 */
export function answerTraining(run: Training, given: TrainingAnswer): Training {
  if (run.state === 'ended') return run;
  const { scenario, seed, today, startedFrom, part, question } = run;
  const { typed, latencyMs, firstKeyMs, inputSource, elapsedMs, kept = [] } = given;
  const grade = gradeAnswer(question, typed);
  if (grade === null) return run;

  const { points: levelPoints, refMs } = levelOf(scenario, question.skillTag);
  const streak = grade.isCorrect ? run.streak + 1 : 0;
  const points = grade.isCorrect ? hitPoints(scenario.scoring, { points: levelPoints, refMs, latencyMs, streak }) : 0;
  const answered = { skillTag: question.skillTag, typed, latencyMs, firstKeyMs, inputSource, ...grade };
  const attempt: TrainingAttempt = kept.length === 0 ? answered : { ...answered, kept };
  const { progress, move, measured } = recordInTraining(scenario, run.progress, attempt, today);
  const next: Common = {
    scenario,
    seed,
    today,
    startedFrom,
    progress,
    points: run.points + points,
    streak,
    answers: [...run.answers, { part, question, points, attempt }],
    moves: move === null ? run.moves : [...run.moves, move],
  };
  // The last measure of a level replaces what an earlier one offered.
  const others = run.offers.filter(({ level }) => level !== measured?.level);
  const offers = measured === null ? run.offers : measured.offer === null ? others : [...others, measured.offer];
  return elapsedMs >= scenario.durationMs ? end(next, offers, 'time') : ask(next, offers);
}

/**
 * Leaving keeps the progress of what was answered. After the duration, the run was whole: only the
 * question that was still open is left out. `elapsedMs` is as in `TrainingAnswer`.
 */
export function leaveTraining(run: Training, elapsedMs = 0): EndedTraining {
  if (run.state === 'ended') return run;
  const { scenario, seed, today, startedFrom, progress, points, streak, answers, moves, offers } = run;
  return end({ scenario, seed, today, startedFrom, progress, points, streak, answers, moves }, offers, elapsedMs >= scenario.durationMs ? 'time' : 'left');
}

function ask(common: Common, offers: readonly TargetTimeOffer[]): TrainingInProgress {
  const { scenario: rules, seed, today, progress, answers } = common;
  return { ...common, state: 'playing', offers, ...nextQuestion({ rules, seed, today, progress, answers }) };
}

function end(common: Common, offers: readonly TargetTimeOffer[], outcome: TrainingOutcome): EndedTraining {
  const { scenario, seed, points, answers } = common;
  const { id, version, fingerprint, scoring } = scenario;
  const result: TrainingResult = {
    scenario: { id, version, fingerprint },
    engineVersion,
    seed,
    outcome,
    countsForRecord: false,
    ...runStats(scoring, points, answers),
    offers,
  };
  return { ...common, state: 'ended', result };
}
