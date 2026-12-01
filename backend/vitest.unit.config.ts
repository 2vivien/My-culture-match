import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Voir vitest.config.ts : dépendances npm des fichiers du front testés depuis tests/unit/web.
  resolve: {
    alias: { 'iso-639-3': fileURLToPath(new URL('./node_modules/iso-639-3/index.js', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
    testTimeout: 30_000,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
      thresholds: {
        statements: 80,
      },
    },
  },
});
