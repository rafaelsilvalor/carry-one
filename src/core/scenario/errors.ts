/** A translation key for each way a scenario can be refused. */
export type ScenarioErrorReason =
  | 'missing'
  | 'unknown_key'
  | 'wrong_type'
  | 'wrong_format'
  | 'not_allowed'
  | 'below_min'
  | 'above_max'
  | 'not_hundredths'
  | 'repeated'
  | 'scenario_not_found'
  | 'scenario_repeated'
  | 'parent_other_version'
  | 'parent_too_deep'
  | 'parent_cycle';

/** Data for a message: the core never returns text. */
export interface ScenarioError {
  /** The file at fault: with `extends`, it can be a parent of the one asked for. */
  scenarioId: string;
  /** As in `rungs[2].points`. Empty when the problem is the whole file. */
  path: string;
  reason: ScenarioErrorReason;
  /** What the file has there. Absent when it has nothing. */
  value?: unknown;
  /** What would be accepted: the closest number, the expected type or format, or the options. */
  limit?: number | string | readonly string[];
}
