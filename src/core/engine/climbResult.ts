import type { RulesVersion } from '../scenario/fingerprint';
import type { ClimbScenario } from '../scenario/loadScenario';
import type { AnsweredInClimb } from './climb';
import type { SkillTag } from './question';
import { engineVersion } from './questionList';
import { rungAt } from './rungList';
import { countHits, median, runStats, type RunStats } from './runStats';

/** `top` is the last rung completed, `mistakes` is too many of them, `left` is leaving in the middle. */
export type Outcome = 'top' | 'mistakes' | 'left';

/** The end of a run. It has no date: whoever stores it adds one. */
export interface ClimbResult extends RunStats {
  /** With `engineVersion`, says whether two records can be compared. */
  scenario: RulesVersion;
  engineVersion: number;
  /** Which questions the run had. Each new run has another. */
  seed: string;
  outcome: Outcome;
  countsForRecord: boolean;
  /** The rung where the run ended. 1 is the first. */
  rung: number;
  /**
   * The level with the lowest accuracy. On a tie, the slowest against the reference time of its
   * rung, so a run without mistakes has one too. `null` only without answers.
   */
  weakPoint: SkillTag | null;
}

interface FinishedClimb {
  scenario: ClimbScenario;
  seed: string;
  rung: number;
  points: number;
  answers: readonly AnsweredInClimb[];
}

export function climbResult({ scenario, seed, rung, points, answers }: FinishedClimb, outcome: Outcome): ClimbResult {
  const { id, version, fingerprint, scoring } = scenario;
  return {
    scenario: { id, version, fingerprint },
    engineVersion,
    seed,
    outcome,
    countsForRecord: outcome !== 'left',
    ...runStats(scoring, points, answers),
    rung,
    weakPoint: weakPoint(scenario, answers),
  };
}

function weakPoint(scenario: ClimbScenario, answers: readonly AnsweredInClimb[]): SkillTag | null {
  const answered = new Set(answers.map(({ attempt }) => attempt.skillTag));
  const levels = [...answered].map((skillTag) => {
    const given = answers.filter(({ attempt }) => attempt.skillTag === skillTag);
    // A level can be in two rungs, so each time is compared with the reference of its own rung.
    const slowness = given.map(({ rung, attempt }) => attempt.latencyMs / rungAt(scenario, rung).refMs);
    return { skillTag, accuracy: countHits(given) / given.length, slowness: median(slowness) ?? 0 };
  });
  // The sort is stable: if everything ties, the level seen first stays first.
  levels.sort((a, b) => a.accuracy - b.accuracy || b.slowness - a.slowness);
  return levels[0]?.skillTag ?? null;
}
