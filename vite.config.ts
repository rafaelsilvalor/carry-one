import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages serves the game from /carry-one/. Set BASE_PATH to publish elsewhere.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? (process.env.BASE_PATH ?? '/carry-one/') : '/',
  plugins: [react()],
}));
