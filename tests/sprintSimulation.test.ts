import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import hard from '../scenarios/sprint-hard.json';
import light from '../scenarios/sprint-light.json';
import medium from '../scenarios/sprint-medium.json';
import training from '../scenarios/training.json';
import type { Player } from '../src/core/engine/simulation';
import { hasty, patient, simulateSprint, simulateSprinter } from '../src/core/engine/sprintSimulation';
import type { SprintScenario } from '../src/core/scenario/loadScenario';
import { loadAny } from './scenarios';
import { scenario } from './sprints';

const few = { runs: 40, seed: 'test' };
const player = (accuracy: Player['accuracy'], pace: Player['pace']): Player => ({ name: 'someone', accuracy, pace });

function published(id: string): SprintScenario {
  const found = loadAny([light, medium, hard], id);
  if (found.run !== 'sprint') throw new Error(`Not a Sprint: ${id}`);
  return found;
}
const ids = ['sprint-light', 'sprint-medium', 'sprint-hard'];

describe('a simulated player of the Sprint', () => {
  it('that is always wrong gets nothing, and fewer answers the longer it waits', () => {
    const wrong = player([0, 0], [1, 1]);
    const waiting = simulateSprinter(scenario, wrong, few, patient);
    expect(waiting).toMatchObject({ meanPoints: 0, accuracy: 0 });
    // 120 s of 5.6 s on average and 2.2 s of waiting: about 15.
    expect(waiting.meanAnswers).toBeGreaterThan(14);
    expect(waiting.meanAnswers).toBeLessThan(17);
    expect(simulateSprinter(scenario, wrong, few, hasty).meanAnswers).toBeGreaterThan(waiting.meanAnswers + 2);
  });

  it('gets no bonus with too few answers, however right', () => {
    const slow = simulateSprinter(scenario, player([1, 1], [4, 4]), few);
    expect(slow.enoughForBonus).toBe(0);
    // Four or five hits without speed, streak or bonus: the first four levels are worth 250.
    expect(slow.medianPoints).toBeLessThan(500);
  });

  it('repeats with the same seed and changes with another', () => {
    const one = player([0.9, 0.7], [0.4, 0.6]);
    expect(simulateSprinter(scenario, one, few)).toEqual(simulateSprinter(scenario, one, few));
    expect(simulateSprinter(scenario, one, { ...few, seed: 'other' })).not.toEqual(simulateSprinter(scenario, one, few));
  });
});

describe('the difficulties of the Sprint', () => {
  it.each(ids)('%s gives each level the points and the time that it has in the Training', (id) => {
    for (const level of published(id).levels) expect(training.track).toContainEqual(level);
  });

  it('have no level in common, and take longer from one to the next', () => {
    const skills = ids.flatMap((id) => published(id).levels.map(({ skill }) => skill));
    expect(new Set(skills).size).toBe(skills.length);
    const means = ids.map((id) => published(id).levels.reduce((total, { refMs }) => total + refMs, 0) / published(id).levels.length);
    expect(means).toEqual(means.toSorted((a, b) => a - b));
    expect(ids.map((id) => published(id).difficulty)).toEqual([1, 2, 3]);
  });

  it.each(ids)('%s pays for care, and not for answers without reading', (id) => {
    expect(simulateSprint(published(id), few).checks).toMatchObject({ carePays: true, guessingFails: true });
  });

  it.each(ids)('%s has questions left for a hand faster than any', (id) => {
    const inhuman = simulateSprinter(published(id), player([1, 1], [0.01, 0.01]), { runs: 2, seed: 'test' });
    // Half a second after each hit: no more than 240 fit.
    expect(inhuman.fewestAnswers).toBeGreaterThan(190);
  });
});

describe('npm run simulate, in a Sprint', () => {
  const run = (...args: string[]) => execFileSync('node', ['scripts/simulate.mjs', ...args], { encoding: 'utf8', stdio: 'pipe' });

  it('prints the same table for the same command', () => {
    const table = run('sprint-hard', '--runs', '10');
    expect(table).toContain('sprint-hard@1');
    expect(table).toContain('enough for bonus');
    expect(run('sprint-hard', '--runs', '10')).toBe(table);
  });

  it('refuses the options of the Training', () => {
    expect(() => run('sprint-light', '--weeks', '2')).toThrow(/--weeks is not for the Sprint/);
  });
});
