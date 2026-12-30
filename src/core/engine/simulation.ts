import type { ClimbScenario } from '../scenario/loadScenario';
import { answer, startClimb, type EndedClimb } from './climb';
import { createRandom, type Random } from './random';
import { rungAt } from './rungList';

/** A value in the first rung and in the last one. In between, it follows a straight line. */
export type FirstToLast = readonly [first: number, last: number];

/**
 * A made-up person. Both values get worse as the rungs go up, and depend only on the rung: this
 * player does not get tired, nervous or better. "80% right" is the mean over the rungs, so who
 * falls early, in the easy ones, is seen to hit more than that.
 */
export interface Player {
  name: string;
  /** The chance of a hit, from 0 to 1. */
  accuracy: FirstToLast;
  /** The mean time of an answer, where 1 is the reference time of the rung. */
  pace: FirstToLast;
}

export const guesser: Player = { name: 'guesser', accuracy: [0.75, 0.45], pace: [0.3, 0.5] };
export const rusher: Player = { name: 'rusher', accuracy: [0.9, 0.7], pace: [0.4, 0.6] };
export const balanced: Player = { name: 'balanced', accuracy: [0.93, 0.83], pace: [0.6, 0.9] };
export const careful: Player = { name: 'careful', accuracy: [0.95, 0.85], pace: [0.9, 1.3] };
export const nearPerfect: Player = { name: 'near-perfect', accuracy: [0.99, 0.95], pace: [0.6, 0.8] };
/** Types any number at once: right by luck in 1 of 17 answers of `add_1d`, and in 1 of 100 or less at the top. */
export const instant: Player = { name: 'instant', accuracy: [0.06, 0.01], pace: [0.05, 0.05] };

export const players: readonly Player[] = [instant, guesser, rusher, balanced, careful, nearPerfect];

export interface SimulationOptions {
  runs: number;
  /** The same seed gives the same summary. */
  seed: string;
}

export interface PlayerSummary {
  player: Player;
  /** Points of a run with the bonus. */
  meanPoints: number;
  medianPoints: number;
  /** Hits over every answer of every run, from 0 to 1. */
  accuracy: number;
  /** The share of runs that completed the last rung, from 0 to 1. */
  reachedTop: number;
  /** The rung where the run ended. 1 is the first. */
  meanRung: number;
}

export interface Simulation {
  players: PlayerSummary[];
  checks: {
    /** Rushing with 80% right gives fewer points than going slowly with 90%. */
    careBeatsRush: boolean;
    /** Each rung is worth more than the one before. */
    rungsRise: boolean;
    /** Who gets 97% right reaches the top in at least half of the runs. */
    topInReach: boolean;
  };
}

/** Plays the Climb with every player. All of them get the same questions and the same luck. */
export function simulate(scenario: ClimbScenario, options: SimulationOptions): Simulation {
  const summaries = players.map((player) => simulatePlayer(scenario, player, options));
  const of = (player: Player) => summaries[players.indexOf(player)];
  return {
    players: summaries,
    checks: {
      careBeatsRush: (of(careful)?.meanPoints ?? 0) > (of(rusher)?.meanPoints ?? 0),
      rungsRise: scenario.rungs.every(({ points }, i) => points > (scenario.rungs[i - 1]?.points ?? 0)),
      topInReach: (of(nearPerfect)?.reachedTop ?? 0) >= 0.5,
    },
  };
}

export function simulatePlayer(scenario: ClimbScenario, player: Player, { runs, seed }: SimulationOptions): PlayerSummary {
  const results = Array.from({ length: runs }, (_, i) => play(scenario, player, `${seed}-${i}`));
  const totals = results.map(({ result }) => result.total).sort((a, b) => a - b);
  const hits = sum(results.map(({ result }) => result.hits));
  const mistakes = sum(results.map(({ result }) => result.mistakes));
  return {
    player,
    meanPoints: sum(totals) / runs,
    medianPoints: middle(totals),
    accuracy: hits / (hits + mistakes),
    reachedTop: results.filter(completedLastRung).length / runs,
    meanRung: sum(results.map(({ rung }) => rung)) / runs,
  };
}

function play(scenario: ClimbScenario, { accuracy, pace }: Player, seed: string): EndedClimb {
  // Without the name of the player, so two players differ by how they play and not by luck.
  const random = createRandom(`player:${seed}`);
  let run = startClimb(scenario, seed);
  while (run.state === 'playing') {
    const { rung, question } = run;
    const isHit = chance(random) < valueAt(accuracy, rung, scenario.rungs.length);
    const latencyMs = timeOf(random, rungAt(scenario, rung).refMs * valueAt(pace, rung, scenario.rungs.length));
    const typed = String(question.answerSpec.value + (isHit ? 0 : 1));
    run = answer(run, { typed, latencyMs, firstKeyMs: latencyMs, inputSource: 'physical_keyboard' });
  }
  return run;
}

/** Also true in a scenario that goes on after the top, where no run ends as `top`. */
function completedLastRung({ scenario, answers }: EndedClimb): boolean {
  const last = scenario.rungs.length;
  return answers.filter(({ rung, attempt }) => rung === last && attempt.isCorrect).length >= scenario.levelUp.hits;
}

export function valueAt([first, last]: FirstToLast, rung: number, rungs: number): number {
  const share = rungs === 1 ? 0.5 : (rung - 1) / (rungs - 1);
  return first + (last - first) * share;
}

/** Two draws make times near the mean more common. They go from half of it to one and a half. */
export function timeOf(random: Random, meanMs: number): number {
  return Math.round(meanMs * (0.5 + (chance(random) + chance(random)) / 2));
}

/** The median of values from the lowest to the highest. */
export function middle(sorted: readonly number[]): number {
  return ((sorted[Math.ceil(sorted.length / 2) - 1] ?? 0) + (sorted[Math.floor(sorted.length / 2)] ?? 0)) / 2;
}

/** From 0 up to, but not, 1. */
export function chance(random: Random): number {
  return random.int(0, 999_999) / 1_000_000;
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
