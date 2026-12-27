// Plays thousands of runs of a scenario with made-up players and prints how each one does.
// Usage: npm run simulate -- [scenario id] [--runs 5000] [--seed simulate]
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runnerImport } from 'vite';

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

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { runs: { type: 'string', default: '5000' }, seed: { type: 'string', default: 'simulate' } },
});
const [id = 'climb-add-sub'] = positionals;
if (!/^[1-9]\d{0,6}$/.test(values.runs)) fail(`--runs must be a whole number from 1 to 9999999, not ${values.runs}`);
const runs = Number(values.runs);

const { loadScenario } = await load('src/core/scenario/loadScenario.ts');
const { simulate } = await load('src/core/engine/simulation.ts');

const folder = join(root, 'scenarios');
const files = readdirSync(folder)
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')));
const loaded = loadScenario(files, id);
if (!loaded.ok) fail(loaded.errors.map((error) => JSON.stringify(error)).join('\n'));

const { scenario } = loaded;
if (scenario.run !== 'climb') fail(`Only the Climb can be simulated, and ${id} is of the kind "${scenario.run}"`);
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
console.log(`${scenario.id}@${scenario.version} ${scenario.fingerprint}, ${runs} runs per player, seed "${values.seed}"

${lines.join('\n')}

Chance and time go in a straight line from the first rung to the last. Accuracy is what was
measured: who falls early only sees the easy rungs.

${verdict(checks.careBeatsRush)}  the careful player (90%) gets more points than the rusher (80%)
${verdict(checks.rungsRise)}  each rung is worth more than the one before
${verdict(checks.topInReach)}  the near-perfect player (97%) reaches the top in at least half of the runs`);
