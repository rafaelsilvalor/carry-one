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

/** One line of the start. All the sprints share one, and `choice` is the difficulty that it opens. */
export interface Row {
  choice: Scenario;
  sprints?: readonly SprintScenario[];
}

/** `lastSprint` is the difficulty that the person chose before, if any. */
export function rowsOf(choices: readonly Scenario[], chosen: Scenario, lastSprint: string | null): Row[] {
  const sprints = choices.filter((choice) => choice.run === 'sprint');
  const [first] = sprints;
  if (first === undefined) return choices.map((choice) => ({ choice }));
  const choice = chosen.run === 'sprint' ? chosen : (sprints.find(({ id }) => id === lastSprint) ?? first);
  return choices.flatMap((other): Row[] => (other === first ? [{ choice, sprints }] : other.run === 'sprint' ? [] : [{ choice: other }]));
}

/** The wanted scenario, or the first one. Undefined only when there is none at all. */
export function chooseScenario(choices: readonly Scenario[], wantedId: string | null): Scenario | undefined {
  return choices.find(({ id }) => id === wantedId) ?? choices[0];
}

function idOf(file: unknown): string | undefined {
  const id = typeof file === 'object' && file !== null && 'id' in file ? file.id : undefined;
  return typeof id === 'string' ? id : undefined;
}
