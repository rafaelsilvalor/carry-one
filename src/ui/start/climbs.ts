import type { ScenarioError } from '../../core/scenario/errors';
import { loadScenario, type Scenario } from '../../core/scenario/loadScenario';

export type ClimbScenario = Extract<Scenario, { run: 'climb' }>;

/**
 * The climbs among the scenario files, from the easiest to the hardest. A bad file only takes
 * itself out, with the ones that inherit from it, and says why. Other kinds of run stay out.
 */
export function loadClimbs(files: readonly unknown[]): { climbs: ClimbScenario[]; errors: ScenarioError[] } {
  const climbs: ClimbScenario[] = [];
  const errors: ScenarioError[] = [];
  for (const id of new Set(files.map(idOf))) {
    if (id === undefined) {
      errors.push({ scenarioId: '', path: 'id', reason: 'missing' });
      continue;
    }
    const loaded = loadScenario(files, id);
    if (!loaded.ok) errors.push(...loaded.errors);
    else if (isClimb(loaded.scenario)) climbs.push(loaded.scenario);
  }
  return { climbs: climbs.sort((a, b) => a.difficulty - b.difficulty), errors };
}

/** The wanted climb, or the easiest one. Undefined only when there is no climb at all. */
export function chooseClimb(climbs: readonly ClimbScenario[], wantedId: string | null): ClimbScenario | undefined {
  return climbs.find(({ id }) => id === wantedId) ?? climbs[0];
}

function isClimb(scenario: Scenario): scenario is ClimbScenario {
  return scenario.run === 'climb';
}

function idOf(file: unknown): string | undefined {
  const id = typeof file === 'object' && file !== null && 'id' in file ? file.id : undefined;
  return typeof id === 'string' ? id : undefined;
}
