import {
  answerPlacement,
  leavePlacement,
  startPlacement,
  type EndedPlacement,
  type Placement,
} from '../../core/engine/placement';
import { levelOf } from '../../core/engine/trainingProgress';
import type { TrainingScenario } from '../../core/scenario/loadScenario';
import type { MessageKey } from '../i18n/translator';
import { skillName } from '../result/resultView';
import { holdMs, viewOf, type RunKind, type RunView } from '../run/runView';
import type { ScreenText } from '../screenText';

/** Nothing here shouts: the test measures, and passing a level is not a prize. */
const placementKind: RunKind<Placement> = {
  answer: answerPlacement,
  leave: leavePlacement,
  momentOf: (_run, { attempt }) => (attempt.isCorrect ? 'hit' : 'miss'),
};

export function openPlacement(scenario: TrainingScenario, seed: string): RunView<Placement> {
  return viewOf(placementKind, startPlacement(scenario, seed));
}

/** For someone at the reference times who passes every level, rounded up to 5 minutes. */
export function minutesOfWholeTest({ track, placement }: TrainingScenario): number {
  const wholeMs = track.reduce((total, { refMs }) => total + (refMs + holdMs.hit) * placement.questions, 0);
  return Math.ceil(wholeMs / 300_000) * 5;
}

export interface PlaceInTest {
  /** 1 is the first of the track. */
  level: number;
  /** 1 is the first of the level. */
  question: number;
}

/** Of the question on the screen, which in a feedback is still the answered one. */
export function placeIn({ phase, run }: Exclude<RunView<Placement>, { phase: 'ended' }>): PlaceInTest {
  const { questions } = run.scenario.placement;
  const before = phase === 'question' ? run.answers.length : run.answers.length - 1;
  return { level: Math.floor(before / questions) + 1, question: (before % questions) + 1 };
}

export interface PlacementSummary {
  /** Where the Training starts. */
  level: MessageKey;
  why: ScreenText;
  /** The target time of each tested level, in the order of the track. */
  times: { name: MessageKey; seconds: number }[];
  /** What these times are. */
  timesHelp: ScreenText[];
}

export function summaryOf({ scenario, outcome, level, targetTimes, answers }: EndedPlacement): PlacementSummary {
  const { track, placement } = scenario;
  const { questions, hitsToPass, targetTimeShare } = placement;
  const hasAnswers = answers.length > 0;
  const tested = hasAnswers ? track.slice(0, levelOf(scenario, level).index + 1) : [];
  const isPassed = ({ skill }: (typeof track)[number]) => targetTimes[skill] !== undefined;
  const timesHelp: ScreenText[] = [{ key: 'placement.times' }];
  if (tested.some(isPassed)) {
    timesHelp.push({ key: 'placement.passedTimes', values: { percent: Math.round(targetTimeShare * 100) } });
  }
  if (!tested.every(isPassed)) timesHelp.push({ key: 'placement.referenceTime' });
  return {
    level: skillName(level),
    why: !hasAnswers
      ? { key: 'placement.noAnswers' }
      : outcome === 'stopped'
        ? { key: 'placement.stopped', values: { hitsToPass, questions } }
        : { key: `placement.${outcome}` },
    times: tested.map(({ skill, refMs }) => ({
      name: skillName(skill),
      seconds: Math.round((targetTimes[skill] ?? refMs) / 100) / 10,
    })),
    timesHelp,
  };
}
