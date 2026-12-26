import type { ScenarioRules } from './format';

/** Which rules a run was played with. A record keeps it, and only equal ones compare. */
export interface RulesVersion {
  id: string;
  version: number;
  /** 16 hexadecimal digits that depend only on the resolved rules. */
  fingerprint: string;
}

/** True when the rules are not the known ones and nobody raised `version`. */
export function rulesChanged(scenario: RulesVersion, known: RulesVersion): boolean {
  return (
    scenario.id === known.id && scenario.version === known.version && scenario.fingerprint !== known.fingerprint
  );
}

/** 64-bit FNV-1a. It finds an edit nobody announced; it is not a defence against forgery. */
export function fingerprintOf(rules: ScenarioRules): string {
  const canonical = canonicalJson(rules);
  let hash = 0xcbf29ce484222325n;
  for (let i = 0; i < canonical.length; i += 1) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(canonical.charCodeAt(i))) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

/** JSON with sorted keys, so the order they were written in does not count. */
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`;
}
