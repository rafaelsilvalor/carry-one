import type { RulesVersion } from '../core/scenario/fingerprint';
import { readRecord } from '../storage/runs';

/** `null` without a record. A run without points sets none: there would be nothing to beat. */
export async function readRecordTotal(rules: RulesVersion): Promise<number | null> {
  return (await readRecord(rules))?.result.total || null;
}
