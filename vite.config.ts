import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { studioDesk } from './tooling/studioDesk.ts';

export default defineConfig({
  plugins: [react(), studioDesk()],
  build: {
    target: 'es2022',
    // three.js alone is ~700 kB minified; warn only when we grow past that baseline.
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      // The game, and the workshop at /studio/, which shares its models but is no part of it.
      input: { main: 'index.html', studio: 'studio/index.html' },
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            // Words and numbers, which lean on nothing else of the game.
            { name: 'data', test: /src[\\/](data|ui[\\/]strings)[\\/]/ },
            // Everything the country is built of, and what that leans on.
            { name: 'world', test: /src[\\/]game[\\/]world[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // The simulation needs no browser; a test of the UI asks for one with `@vitest-environment`.
    environment: 'node',
    restoreMocks: true,
    // Some tests play whole chapters of the game: half a minute each on a laptop that has nothing
    // else to do, and twice that on a busy one.
    testTimeout: 100_000,
  },
});
