import type { SprintScenario } from '../scenario/loadScenario';
import { createRandom } from './random';
import {
  careful,
  chance,
  instant,
  middle,
  nearPerfect,
  players,
  rusher,
  sum,
  timeOf,
  valueAt,
  type Player,
  type SimulationOptions,
} from './simulation';
import { answerSprint, leaveSprint, startSprint, type EndedSprint, type Sprint } from './sprint';

/** What the screen takes from the two minutes after each answer: the specification of the Sprint. */
export interface Waits {
  afterHitMs: number;
  /** The right answer is on the screen. */
  afterMistakeMs: number;
}

/** Nobody skips the right answer. */
export const patient: Waits = { afterHitMs: 500, afterMistakeMs: 2200 };
/** Everybody skips it as soon as the game allows. */
export const hasty: Waits = { afterHitMs: 500, afterMistakeMs: 400 };

export interface SprintSummary {
  player: Player;
  /** Points of a run with the bonus. */
  meanPoints: number;
  medianPoints: number;
  /** One run in ten is below the first, and one in ten above the second. */
  usualPoints: readonly [low: number, high: number];
  /** Hits over every answer of every run, from 0 to 1. */
  accuracy: number;
  meanAnswers: number;
  fewestAnswers: number;
  /** The share of runs with enough answers for the bonus, from 0 to 1. */
  enoughForBonus: number;
}

export interface SprintSimulation {
  players: SprintSummary[];
  /** Someone as quick as the rusher, with the accuracy of who goes slowly, over the points of the rusher. */
  gainOfCare: number;
  checks: {
    /** At the same pace, 90% right gives more points than 80%, by more than the hits alone. */
    carePays: boolean;
    /** Who answers without reading gets less than a quarter of who goes slowly. */
    guessingFails: boolean;
    /** Who goes slowly has enough answers for the bonus in at least nine runs of ten. */
    bonusInReach: boolean;
  };
}

/** Plays the Sprint with every player. All of them get the same questions and the same luck. */
export function simulateSprint(scenario: SprintScenario, options: SimulationOptions, waits: Waits = patient): SprintSimulation {
  const summaries = players.map((player) => simulateSprinter(scenario, player, options, waits));
  const of = (player: Player) => summaries[players.indexOf(player)] as SprintSummary;
  const quickAndRight = simulateSprinter(scenario, { ...rusher, accuracy: careful.accuracy }, options, waits);
  const gainOfCare = quickAndRight.meanPoints / of(rusher).meanPoints;
  return {
    players: summaries,
    gainOfCare,
    checks: {
      carePays: gainOfCare > quickAndRight.accuracy / of(rusher).accuracy,
      guessingFails: of(instant).meanPoints < of(careful).meanPoints / 4,
      bonusInReach: of(careful).enoughForBonus >= 0.9 && of(nearPerfect).enoughForBonus >= 0.9,
    },
  };
}

export function simulateSprinter(
  scenario: SprintScenario,
  player: Player,
  { runs, seed }: SimulationOptions,
  waits: Waits = patient,
): SprintSummary {
  const results = Array.from({ length: runs }, (_, i) => play(scenario, player, `${seed}-${i}`, waits));
  const totals = results.map(({ result }) => result.total).sort((a, b) => a - b);
  const answers = results.map((run) => run.answers.length);
  return {
    player,
    meanPoints: sum(totals) / runs,
    medianPoints: middle(totals),
    usualPoints: [totals[Math.floor(runs / 10)] ?? 0, totals[Math.ceil(runs * 0.9) - 1] ?? 0],
    accuracy: sum(results.map(({ result }) => result.hits)) / Math.max(1, sum(answers)),
    meanAnswers: sum(answers) / runs,
    fewestAnswers: Math.min(...answers),
    enoughForBonus: answers.filter((count) => count >= scenario.answersForBonus).length / runs,
  };
}

/** Chance and pace go in a straight line along the levels, as in the rungs of the Climb. */
function play(scenario: SprintScenario, { accuracy, pace }: Player, seed: string, waits: Waits): EndedSprint {
  const random = createRandom(`player:${seed}`);
  let run: Sprint = startSprint(scenario, seed);
  let shownAt = 0;
  while (run.state === 'playing') {
    const { question } = run;
    const level = scenario.levels.findIndex(({ skill }) => skill === question.skillTag);
    const refMs = scenario.levels[level]?.refMs ?? 0;
    const isHit = chance(random) < valueAt(accuracy, level + 1, scenario.levels.length);
    const latencyMs = timeOf(random, refMs * valueAt(pace, level + 1, scenario.levels.length));
    const elapsedMs = shownAt + latencyMs;
    const typed = String(question.answerSpec.value + (isHit ? 0 : 1));
    run = answerSprint(run, { typed, latencyMs, firstKeyMs: latencyMs, inputSource: 'physical_keyboard', elapsedMs });
    shownAt = elapsedMs + (isHit ? waits.afterHitMs : waits.afterMistakeMs);
    if (shownAt >= scenario.durationMs) run = leaveSprint(run, shownAt);
  }
  return run;
}
