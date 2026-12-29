import type { ScenarioError } from './errors';
import { fingerprintOf, type RulesVersion } from './fingerprint';
import { extendsPattern, rulesOf, validate, type ScenarioData } from './format';

/** Every rule of a run, already inherited and validated. `run` says which kind, and each run takes its own. */
export type Scenario = ScenarioData & RulesVersion;
export type ClimbScenario = Extract<Scenario, { run: 'climb' }>;
export type TrainingScenario = Extract<Scenario, { run: 'training' }>;
export type SprintScenario = Extract<Scenario, { run: 'sprint' }>;

export type LoadedScenario = { ok: true; scenario: Scenario } | { ok: false; errors: ScenarioError[] };

/** How many files a scenario can inherit through. Nobody can follow more than a few by hand. */
const maxParents = 16;

type JsonObject = Record<string, unknown>;

/**
 * Loads the scenario with this id. `files` has the content of every scenario available,
 * already parsed, because a scenario can inherit from another with `extends`.
 */
export function loadScenario(files: readonly unknown[], id: string): LoadedScenario {
  const result = resolve(files.filter(isObject), id, []);
  if (Array.isArray(result)) return { ok: false, errors: result };
  return { ok: true, scenario: { ...result, fingerprint: fingerprintOf(rulesOf(result)) } };
}

function resolve(files: readonly JsonObject[], id: string, children: readonly string[]): ScenarioData | ScenarioError[] {
  const [file, repeated] = files.filter((candidate) => candidate.id === id);
  if (file === undefined) return [{ scenarioId: id, path: '', reason: 'scenario_not_found' }];
  if (repeated !== undefined) return [{ scenarioId: id, path: 'id', reason: 'scenario_repeated', value: id }];
  if (!Object.hasOwn(file, 'extends')) return validate(file, id);

  const { extends: value, ...own } = file;
  const refused = { scenarioId: id, path: 'extends', value };
  const [, parentId, version] = (typeof value === 'string' && extendsPattern.exec(value)) || [];
  if (parentId === undefined) return [{ ...refused, reason: 'wrong_format', limit: extendsPattern.source }];
  const lineage = [...children, id];
  if (lineage.includes(parentId)) return [{ ...refused, reason: 'parent_cycle' }];
  if (lineage.length > maxParents) return [{ ...refused, reason: 'parent_too_deep', limit: maxParents }];
  if (!files.some((candidate) => candidate.id === parentId)) return [{ ...refused, reason: 'scenario_not_found' }];

  const parent = resolve(files, parentId, lineage);
  if (Array.isArray(parent)) return parent;
  if (String(parent.version) !== version) {
    return [{ ...refused, reason: 'parent_other_version', limit: `${parentId}@${parent.version}` }];
  }
  // Another kind of run would bring rules that this file never wrote and cannot remove.
  if (Object.hasOwn(own, 'run') && own.run !== parent.run) {
    return [{ scenarioId: id, path: 'run', reason: 'not_allowed', value: own.run, limit: [parent.run] }];
  }
  return validate(merge(rulesOf(parent), own), id, own);
}

/** Objects merge key by key. Anything else, lists included, is replaced whole. */
function merge(parent: JsonObject, child: JsonObject): JsonObject {
  const changes = Object.entries(child).map(([key, value]) => {
    const inherited = Object.hasOwn(parent, key) ? parent[key] : undefined;
    return [key, isObject(inherited) && isObject(value) ? merge(inherited, value) : value];
  });
  // Unlike assigning, fromEntries keeps a `__proto__` key as data, and the format refuses it.
  return Object.fromEntries([...Object.entries(parent), ...changes]);
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
