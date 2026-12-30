import type { RulesVersion } from '../core/scenario/fingerprint';
import { readRecord } from '../storage/runs';

export interface RecordReached {
  total: number;
  /** Where the run of the record ended. 1 is the first. A Sprint has none. */
  rung?: number;
}

/** `null` without a record. A run without points sets none: there would be nothing to beat. */
export async function readRecordReached(rules: RulesVersion): Promise<RecordReached | null> {
  return recordReached(await readRecord(rules));
}

export function recordReached(record: Awaited<ReturnType<typeof readRecord>>): RecordReached | null {
  const result = record?.result;
  if (!result || result.total <= 0) return null;
  return { total: result.total, ...('rung' in result ? { rung: result.rung } : {}) };
}

export async function readRecordTotal(rules: RulesVersion): Promise<number | null> {
  return (await readRecordReached(rules))?.total ?? null;
}
