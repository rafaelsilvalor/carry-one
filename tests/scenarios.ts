import type { ScenarioError } from '../src/core/scenario/errors';
import {
  loadScenario,
  type ClimbScenario,
  type Scenario,
  type SprintScenario,
  type TrainingScenario,
} from '../src/core/scenario/loadScenario';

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

/** A scenario of any kind of run. */
export function loadAny(files: readonly unknown[], id: string): Scenario {
  const loaded = loadScenario(files, id);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
  return loaded.scenario;
}

export function load(files: readonly unknown[], id = 'climb-add-sub'): ClimbScenario {
  const scenario = loadAny(files, id);
  if (scenario.run !== 'climb') throw new Error(`Not a Climb: ${scenario.run}`);
  return scenario;
}

export function loadTraining(file: unknown): TrainingScenario {
  const scenario = loadAny([file], 'training');
  if (scenario.run !== 'training') throw new Error(`Not a Training: ${scenario.run}`);
  return scenario;
}

export function loadSprint(file: unknown): SprintScenario {
  const scenario = loadAny([file], 'sprint-test');
  if (scenario.run !== 'sprint') throw new Error(`Not a Sprint: ${scenario.run}`);
  return scenario;
}

export function errorsOf(files: readonly unknown[], id = 'climb-add-sub'): ScenarioError[] {
  const loaded = loadScenario(files, id);
  return loaded.ok ? [] : loaded.errors;
}
