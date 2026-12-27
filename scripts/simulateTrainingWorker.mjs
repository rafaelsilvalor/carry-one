// One thread of simulateTraining.mjs: gets a job, answers with its summary, and waits for the next.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parentPort } from 'node:worker_threads';
import { runnerImport } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = async (path) =>
  (await runnerImport(join(root, path), { root, configFile: false, logLevel: 'error' })).module;

const loading = Promise.all([load('src/core/scenario/loadScenario.ts'), load('src/core/engine/trainingSummary.ts')]);

parentPort.on('message', async ({ index, files, id, trainee, options }) => {
  const [{ loadScenario }, { simulateTraining }] = await loading;
  const loaded = loadScenario(files, id);
  if (!loaded.ok) throw new Error(JSON.stringify(loaded.errors));
  parentPort.postMessage({ index, summary: simulateTraining(loaded.scenario, trainee, options) });
});
