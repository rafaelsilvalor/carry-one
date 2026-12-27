import { execFileSync, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import climbAddSub from '../scenarios/climb-add-sub.json';
import climbAllAreas from '../scenarios/climb-all-areas.json';
import { simulate, simulatePlayer, type Player } from '../src/core/engine/simulation';
import { load, withValue } from './scenarios';

const scenario = load([climbAddSub]);
const few = { runs: 300, seed: 'test' };

function player(accuracy: Player['accuracy'], pace: Player['pace'] = [0.1, 0.1]): Player {
  return { name: 'someone', accuracy, pace };
}

describe('a simulated player', () => {
  it('that is always right and fast gets every point there is', () => {
    // By hand: 156 + 279 + 432 + 615 + 828 + 1200 + 1500 + 1800 = 6810, and 25% more without mistakes.
    expect(simulatePlayer(scenario, player([1, 1]), few)).toMatchObject({
      meanPoints: 8513,
      medianPoints: 8513,
      accuracy: 1,
      reachedTop: 1,
      meanRung: 8,
    });
  });

  it('that is always wrong gets nothing and stays in the first rung', () => {
    expect(simulatePlayer(scenario, player([0, 0]), few)).toMatchObject({
      meanPoints: 0,
      accuracy: 0,
      reachedTop: 0,
      meanRung: 1,
    });
  });

  it('is right as often as the profile says', () => {
    const { accuracy } = simulatePlayer(scenario, player([0.8, 0.8]), { runs: 2000, seed: 'test' });
    expect(accuracy).toBeGreaterThan(0.78);
    expect(accuracy).toBeLessThan(0.82);
  });

  it('gets worse as the rungs go up', () => {
    const { meanRung, reachedTop } = simulatePlayer(scenario, player([1, 0]), few);
    expect(meanRung).toBeGreaterThan(2);
    expect(reachedTop).toBe(0);
  });

  it('gets fewer points when slower', () => {
    const slow = simulatePlayer(scenario, player([1, 1], [3, 3]), few);
    // The same sum without the 1.5 of speed: 4540, and 25% more.
    expect(slow.meanPoints).toBe(5675);
  });

  it('can reach the top of a run that does not end there', () => {
    const endless = load([withValue(climbAddSub, ['end', 'atTop'], false)]);
    const { reachedTop, meanRung } = simulatePlayer(endless, player([0.97, 0.97]), { ...few, runs: 50 });
    expect(reachedTop).toBeGreaterThan(0.5);
    expect(meanRung).toBeGreaterThan(7);
  });
});

describe('the simulation of climb-add-sub', () => {
  it('repeats with the same seed and changes with another', () => {
    expect(simulate(scenario, few)).toEqual(simulate(scenario, few));
    expect(simulate(scenario, { ...few, seed: 'other' })).not.toEqual(simulate(scenario, few));
  });

  it('passes the three checks', () => {
    expect(simulate(scenario, few).checks).toEqual({ careBeatsRush: true, rungsRise: true, topInReach: true });
  });

  it('gives almost nothing to who answers without looking', () => {
    const { players } = simulate(scenario, few);
    const points = Object.fromEntries(players.map(({ player: { name }, meanPoints }) => [name, meanPoints]));
    expect(points.instant).toBeLessThan((points.careful ?? 0) / 20);
  });

  it('fails the checks of a scenario that breaks them', () => {
    const flat = load([withValue(climbAddSub, ['rungs', 1, 'points'], 20)]);
    expect(simulate(flat, few).checks.rungsRise).toBe(false);
    const harsh = load([withValue(climbAddSub, ['end', 'mistakes'], 1)]);
    expect(simulate(harsh, few).checks.topInReach).toBe(false);
    const speedy = load([withValue(climbAddSub, ['scoring', 'speed', 'max'], 20)]);
    expect(simulate(speedy, few).checks.careBeatsRush).toBe(false);
  });
});

describe('climb-all-areas', () => {
  const allAreas = load([climbAddSub, climbAllAreas], 'climb-all-areas');

  it('passes the three checks', () => {
    expect(simulate(allAreas, few).checks).toEqual({ careBeatsRush: true, rungsRise: true, topInReach: true });
  });

  it('has every area', () => {
    const skills = allAreas.rungs.flatMap((rung) => rung.skills);
    const areas = skills.map((skill) => (skill.startsWith('mul_table_') ? 'mul_table' : skill.split('_')[0]));
    expect(new Set(areas)).toEqual(new Set(['add', 'sub', 'mul_table', 'mul', 'div', 'chain']));
    expect(new Set(skills).size).toBe(skills.length);
  });

  it('never gives less time than the rung before', () => {
    const times = allAreas.rungs.map(({ refMs }) => refMs);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });
});

describe('npm run simulate', () => {
  function run(...args: string[]): string {
    return execFileSync('node', ['scripts/simulate.mjs', ...args], { encoding: 'utf8', stdio: 'pipe' });
  }

  it('prints the same table for the same command, and climb-add-sub is the default', () => {
    const table = run('--runs', '20');
    expect(table).toContain('careful');
    expect(run('climb-add-sub', '--runs', '20')).toBe(table);
  });

  it('plays the Training, always the same for the same command', () => {
    const small = ['training', '--people', '1', '--weeks', '1'];
    const report = run(...small);
    expect(report).toContain('1 people of each kind, 1 weeks');
    expect(report).toContain('skipper');
    expect(run(...small)).toBe(report);
  });

  it('compares rules and choices that are really different', () => {
    const report = run('training', '--people', '2', '--weeks', '3');
    /** The rows of a section, without what says which one it is. */
    const rows = (title: string, person: string) => {
      const section = report.split(/\n\n(?=[A-Z])/).find((text) => text.startsWith(title));
      return section?.split('\n').filter((line) => line.startsWith(person)) ?? [];
    };
    const numbers = (row: string) => row.replace(/^.*?(as it is|mix \d, \d, \d|last 30|falls below 12|takes all|takes none|own time|reference time|reference) +/, '');
    const different = (title: string, person: string) => new Set(rows(title, person).map(numbers)).size;
    expect(different('OTHER MIXES', '80%')).toBe(3);
    expect(different('OTHER WAYS', 'rusher')).toBe(3);
    expect(different('THE SHORTER TARGET TIME', '97%')).toBe(2);
    expect(rows('THE SHORTER TARGET TIME', '97%')[1]).toMatch(/takes all.* 0\.\d\d/);
    // Who is quick gets the reference time both ways. trainingSimulation.test.ts has someone slow.
    expect(rows('AFTER A PLACEMENT TEST', '80%')).toHaveLength(2);
    expect(different('AFTER A PLACEMENT TEST', '80%')).toBe(1);
    expect(different('SLOW BUT RIGHT', '90%')).toBe(4);
  });

  it('refuses an extra word and an option that does not exist, in one line', () => {
    const errorOf = (...args: string[]) => spawnSync('node', ['scripts/simulate.mjs', ...args], { encoding: 'utf8' });
    const extra = errorOf('training', 'climb-add-sub');
    expect(extra).toMatchObject({ status: 1, stdout: '' });
    expect(extra.stderr.trim()).toBe('Only one scenario at a time: climb-add-sub is left over');
    const unknown = errorOf('--person', '3');
    expect(unknown.status).toBe(1);
    expect(unknown.stderr).toMatch(/^Unknown option '--person'/);
    expect(unknown.stderr.trim().split('\n')).toHaveLength(1);
  });

  it('refuses in one kind of run the options of the other', () => {
    expect(() => run('training', '--runs', '20')).toThrow(/--runs is not for the Training/);
    expect(() => run('--people', '20')).toThrow(/--people is not for the Climb/);
    expect(() => run('climb-add-sub', '--weeks', '2')).toThrow(/--weeks is not for the Climb/);
    expect(() => run('training', '--people', '0')).toThrow(/--people must be a whole number/);
  });

  it('refuses a scenario that does not exist and a number of runs that is not one', () => {
    expect(() => run('climb-nothing')).toThrow(/scenario_not_found/);
    expect(() => run('--runs', 'many')).toThrow(/--runs/);
  });
});
