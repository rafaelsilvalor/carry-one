import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// GitHub Pages serves the game from /carry-one/. Set BASE_PATH to publish elsewhere.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? (process.env.BASE_PATH ?? '/carry-one/') : '/',
  plugins: [react()],
  // Some tests draw every question of a level, or compile the core: slow on a busy machine.
  test: { testTimeout: 30_000 },
}));
