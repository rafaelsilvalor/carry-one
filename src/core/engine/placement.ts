import type { RulesVersion } from '../scenario/fingerprint';
import type { TrainingRules } from '../scenario/format';
import type { TrainingScenario } from '../scenario/loadScenario';
import type { Attempt } from '../telemetry/attempt';
import { gradeAnswer } from '../validators/gradeAnswer';
import type { Answer } from './climb';
import type { Question, SkillTag } from './question';
import { engineVersion, questionList } from './questionList';
import { countHits, median } from './runStats';
import { levelOf, shortestTargetTime, startOfTrack, type TrainingProgress } from './trainingProgress';

export interface AnsweredInPlacement {
  question: Question;
  attempt: Attempt;
}

interface Common {
  scenario: TrainingScenario;
  seed: string;
  /** Where the person is in the track, and where the Training starts if the test ends here. */
  level: SkillTag;
  /** Of the levels that the person passed, in milliseconds. */
  targetTimes: TrainingProgress['targetTimes'];
  answers: readonly AnsweredInPlacement[];
}

/** `stopped` is at the first level that was not passed, and `top` is after passing them all. */
export type PlacementOutcome = 'stopped' | 'top' | 'left';

/** What to store, together with the answers. */
export interface PlacementResult {
  scenario: RulesVersion;
  engineVersion: number;
  seed: string;
  level: SkillTag;
  targetTimes: TrainingProgress['targetTimes'];
}

export type PlacementInProgress = Common & { state: 'playing'; question: Question };
export type EndedPlacement = Common & { state: 'ended'; outcome: PlacementOutcome; result: PlacementResult };

/**
 * The test that finds where a person starts in the Training, as plain data. Every function here returns
 * a new one and changes nothing. It gives no points and no mastery.
 */
export type Placement = PlacementInProgress | EndedPlacement;

export function startPlacement(scenario: TrainingScenario, seed: string): PlacementInProgress {
  return ask({ scenario, seed, level: startOfTrack(scenario).level, targetTimes: {}, answers: [] });
}

/** Returns the same test when nothing was typed or when it has already ended. */
export function answerPlacement(run: Placement, { typed, latencyMs, firstKeyMs, inputSource }: Answer): Placement {
  if (run.state === 'ended') return run;
  const { scenario, seed, level, targetTimes, question } = run;
  const grade = gradeAnswer(question, typed);
  if (grade === null) return run;

  const attempt = { skillTag: question.skillTag, typed, latencyMs, firstKeyMs, inputSource, ...grade };
  const next: Common = { scenario, seed, level, targetTimes, answers: [...run.answers, { question, attempt }] };
  const inLevel = answersIn(next);
  const { questions, hitsToPass } = scenario.placement;
  if (inLevel.length < questions) return ask(next);
  if (countHits(inLevel) < hitsToPass) return end(next, 'stopped');

  const { index, refMs } = levelOf(scenario, level);
  const passed = { ...next, targetTimes: { ...targetTimes, [level]: targetTimeOf(scenario, refMs, inLevel) } };
  const following = scenario.track[index + 1];
  return following === undefined ? end(passed, 'top') : ask({ ...passed, level: following.skill });
}

/** Leaving in the middle keeps the levels that are whole. */
export function leavePlacement(run: Placement): EndedPlacement {
  if (run.state === 'ended') return run;
  const { scenario, seed, level, targetTimes, answers } = run;
  return end({ scenario, seed, level, targetTimes, answers }, 'left');
}

function answersIn({ level, answers }: Common): AnsweredInPlacement[] {
  return answers.filter(({ question }) => question.skillTag === level);
}

/** Never under the reference time: a shorter one traps the person in the level, as docs/adr/0021 shows. */
function targetTimeOf({ placement }: TrainingRules, refMs: number, inLevel: readonly AnsweredInPlacement[]): number {
  const typical = median(inLevel.filter(({ attempt }) => attempt.isCorrect).map(({ attempt }) => attempt.latencyMs));
  if (typical === null) throw new Error('A level was passed without a hit');
  // Whole hundredths keep the product exact, as in mastery.ts.
  const target = Math.round((typical * Math.round(placement.targetTimeShare * 100)) / 100);
  return Math.max(target, refMs, shortestTargetTime);
}

/** The list is drawn again from the seed, so the test holds no iterator: docs/adr/0008. */
function ask(common: Common): PlacementInProgress {
  const list = questionList(common.level, common.seed);
  answersIn(common).forEach(() => list.next());
  return { ...common, state: 'playing', question: list.next().value };
}

function end(common: Common, outcome: PlacementOutcome): EndedPlacement {
  const { scenario, seed, level, targetTimes } = common;
  const { id, version, fingerprint } = scenario;
  const result = { scenario: { id, version, fingerprint }, engineVersion, seed, level, targetTimes };
  return { ...common, state: 'ended', outcome, result };
}
