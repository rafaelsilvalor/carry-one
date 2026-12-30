import type { RulesVersion } from '../scenario/fingerprint';
import type { ClimbScenario } from '../scenario/loadScenario';
import type { AnsweredInClimb } from './climb';
import type { SkillTag } from './question';
import { engineVersion } from './questionList';
import { rungAt } from './rungList';
import { runStats, weakPoint, type RunStats } from './runStats';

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
    // A level can be in two rungs, so each time is compared with the reference of its own rung.
    weakPoint: weakPoint(answers, (given) => rungAt(scenario, given.rung).refMs),
  };
}
