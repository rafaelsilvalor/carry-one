/** A translation key for each way a value of a data file can be refused. */
export type FormatErrorReason =
  | 'missing'
  | 'unknown_key'
  | 'wrong_type'
  | 'wrong_format'
  | 'not_allowed'
  | 'below_min'
  | 'above_max'
  | 'not_hundredths'
  | 'repeated';

/** A translation key for each way a scenario can be refused. */
export type ScenarioErrorReason =
  | FormatErrorReason
  | 'scenario_not_found'
  | 'scenario_repeated'
  | 'parent_other_version'
  | 'parent_too_deep'
  | 'parent_cycle';

/** Data for a message: the core never returns text. */
export interface FormatError {
  /** As in `rungs[2].points`. Empty when the problem is the whole file. */
  path: string;
  reason: FormatErrorReason;
  /** What the file has there. Absent when it has nothing. */
  value?: unknown;
  /** What would be accepted: the closest number, the expected type or format, or the options. */
  limit?: number | string | readonly string[];
}

export interface ScenarioError extends Omit<FormatError, 'reason'> {
  /** The file at fault: with `extends`, it can be a parent of the one asked for. */
  scenarioId: string;
  reason: ScenarioErrorReason;
}
