import { defineConfig } from '@playwright/test';

const published = 'http://localhost:4321/carry-one/';
const dev = 'http://localhost:4322/';

// Vite refuses a second server of the same project, and `npm run dev` may be open.
const serve = '--strictPort --bypass-lock';

/** The fake language, other themes, the modules of the game that a test reads the progress with, and the help on a page of its own. */
const onlyInDev = ['longTexts.spec.ts', 'mistakeHelp.spec.ts', 'placement.spec.ts', 'theme.spec.ts', 'tilt.spec.ts', 'trainingScreens.spec.ts'];

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: '100%',
  forbidOnly: Boolean(process.env.CI),
  // A test that only passes the second time hides a defect in the game or in the test.
  retries: 0,
  // Two tests go through every screen of the game.
  timeout: 60_000,
  reporter: 'list',
  use: {
    locale: 'en-US',
    viewport: { width: 1280, height: 800 },
    // Only e2e/offline.spec.ts has it: here it would hide from the tests what they change on the network.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'published', testIgnore: onlyInDev, use: { baseURL: published } },
    { name: 'dev', testMatch: onlyInDev, use: { baseURL: dev } },
  ],
  webServer: [
    {
      command: `npm run build && npm run preview -- --port 4321 ${serve}`,
      env: { BASE_PATH: '/carry-one/' },
      url: published,
    },
    { command: `npm run dev -- --port 4322 ${serve}`, url: dev },
  ],
});
