// Plays a scenario with made-up players and prints how each one does: thousands of runs of a Climb,
// or weeks of daily Training.
// Usage: npm run simulate -- [scenario id] [--runs 5000] [--seed simulate]
//        npm run simulate -- training [--people 20] [--weeks 8] [--seed simulate]
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';
import { simulateTrainings } from './simulateTraining.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function fail(message) {
  console.error(message);
  process.exit(1);
}

/** Node runs TypeScript, but does not find imports without an extension. Vite does. */
async function load(path) {
  const { module } = await runnerImport(join(root, path), { root, configFile: false, logLevel: 'error' });
  return module;
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        runs: { type: 'string' },
        people: { type: 'string' },
        weeks: { type: 'string' },
        seed: { type: 'string', default: 'simulate' },
      },
    });
  } catch (error) {
    return fail(error.message);
  }
}

const { values, positionals } = readArguments();
const [id = 'climb-add-sub', ...extra] = positionals;
if (extra.length > 0) fail(`Only one scenario at a time: ${extra.join(' ')} is left over`);

/** The number of an option, which only one kind of run takes. */
function count(name, standard, digits) {
  const value = values[name] ?? standard;
  if (!new RegExp(`^[1-9]\\d{0,${digits - 1}}$`).test(value)) {
    fail(`--${name} must be a whole number from 1 to ${'9'.repeat(digits)}, not ${value}`);
  }
  return Number(value);
}

function refuse(names, kind) {
  const given = names.find((name) => values[name] !== undefined);
  if (given !== undefined) fail(`--${given} is not for ${kind}`);
}

const { loadScenario } = await load('src/core/scenario/loadScenario.ts');
const { simulate } = await load('src/core/engine/simulation.ts');

const folder = join(root, 'scenarios');
const files = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')));
const loaded = loadScenario(files, id);
if (!loaded.ok) fail(loaded.errors.map((error) => JSON.stringify(error)).join('\n'));

const { scenario } = loaded;
if (scenario.run === 'training') {
  refuse(['runs'], 'the Training: use --people and --weeks');
  const people = count('people', '20', 5);
  const weeks = count('weeks', '8', 3);
  console.log(await simulateTrainings({ load, files, scenario, people, weeks, seed: values.seed }));
} else {
  refuse(['people', 'weeks'], 'the Climb: use --runs');
  console.log(climbReport(count('runs', '5000', 7)));
}

function climbReport(runs) {
  const { players, checks } = simulate(scenario, { runs, seed: values.seed });

  const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat('en', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const range = ([first, last], format) => `${format(first)} to ${format(last)}`;

  const rows = [
    ['player', 'chance of a hit', 'time / reference', 'mean pts', 'median pts', 'accuracy', 'reach top', 'mean rung'],
    ...players.map(({ player, meanPoints, medianPoints, accuracy, reachedTop, meanRung }) => [
      player.name,
      range(player.accuracy, (value) => `${Math.round(value * 100)}%`),
      range(player.pace, (value) => value.toFixed(2)),
      whole.format(meanPoints),
      whole.format(medianPoints),
      percent.format(accuracy),
      percent.format(reachedTop),
      meanRung.toFixed(1),
    ]),
  ];
  const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => row[column].length)));
  const lines = rows.map((row) =>
    row.map((cell, column) => (column === 0 ? cell.padEnd(widths[column]) : cell.padStart(widths[column]))).join('  '),
  );

  const verdict = (passed) => (passed ? 'PASS' : 'FAIL');
  return `${scenario.id}@${scenario.version} ${scenario.fingerprint}, ${runs} runs per player, seed "${values.seed}"

${lines.join('\n')}

Chance and time go in a straight line from the first rung to the last. Accuracy is what was
measured: who falls early only sees the easy rungs.

${verdict(checks.careBeatsRush)}  the careful player (90%) gets more points than the rusher (80%)
${verdict(checks.rungsRise)}  each rung is worth more than the one before
${verdict(checks.topInReach)}  the near-perfect player (97%) reaches the top in at least half of the runs`;
}
