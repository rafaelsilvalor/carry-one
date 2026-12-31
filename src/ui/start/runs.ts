import type { ScenarioError } from '../../core/scenario/errors';
import { loadScenario, type ClimbScenario, type Scenario, type SprintScenario } from '../../core/scenario/loadScenario';

/**
 * The climbs and the sprints among the scenario files, each from the easiest to the hardest. A bad file only takes
 * itself out, with the ones that inherit from it, and says why. The Training stays out.
 */
export function loadRuns(files: readonly unknown[]): { climbs: ClimbScenario[]; sprints: SprintScenario[]; errors: ScenarioError[] } {
  const climbs: ClimbScenario[] = [];
  const sprints: SprintScenario[] = [];
  const errors: ScenarioError[] = [];
  for (const id of new Set(files.map(idOf))) {
    if (id === undefined) {
      errors.push({ scenarioId: '', path: 'id', reason: 'missing' });
      continue;
    }
    const loaded = loadScenario(files, id);
    if (!loaded.ok) errors.push(...loaded.errors);
    else if (loaded.scenario.run === 'climb') climbs.push(loaded.scenario);
    else if (loaded.scenario.run === 'sprint') sprints.push(loaded.scenario);
  }
  const byDifficulty = (a: Scenario, b: Scenario) => a.difficulty - b.difficulty;
  return { climbs: climbs.sort(byDifficulty), sprints: sprints.sort(byDifficulty), errors };
}

/** The wanted scenario, or the first one. Undefined only when there is none at all. */
export function chooseScenario(choices: readonly Scenario[], wantedId: string | null): Scenario | undefined {
  return choices.find(({ id }) => id === wantedId) ?? choices[0];
}

function idOf(file: unknown): string | undefined {
  const id = typeof file === 'object' && file !== null && 'id' in file ? file.id : undefined;
  return typeof id === 'string' ? id : undefined;
}
