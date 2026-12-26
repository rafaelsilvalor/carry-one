import type { ScenarioError } from '../src/core/scenario/errors';
import { loadScenario, type Scenario } from '../src/core/scenario/loadScenario';

export type Path = readonly (string | number)[];

/** A copy of the data with one value replaced, or removed when it is `undefined`. */
export function withValue(data: unknown, [key, ...rest]: Path, value: unknown): unknown {
  if (key === undefined) return value;
  const copy = structuredClone(data) as Record<string | number, unknown>;
  const next = withValue(copy[key], rest, value);
  if (next === undefined) Reflect.deleteProperty(copy, key);
  else copy[key] = next;
  return copy;
}

export function load(files: readonly unknown[], id = 'climb-add-sub'): Scenario {
  const loaded = loadScenario(files, id);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
  return loaded.scenario;
}

export function errorsOf(files: readonly unknown[], id = 'climb-add-sub'): ScenarioError[] {
  const loaded = loadScenario(files, id);
  return loaded.ok ? [] : loaded.errors;
}
