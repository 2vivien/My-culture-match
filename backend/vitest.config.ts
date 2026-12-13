import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Les tests de logique web (tests/unit/web) importent des fichiers du front : leurs dépendances npm
  // sont résolues depuis le node_modules du backend, celui du front n'étant pas installé en CI.
  resolve: {
    alias: { 'iso-639-3': fileURLToPath(new URL('./node_modules/iso-639-3/index.js', import.meta.url)) },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    // Voir vitest.integration.config.ts (#373) : infra réelle vérifiée avant
    // les tests d'intégration ; sans infra locale, lancer via test:unit.
    globalSetup: ['./tests/integration/setup.ts'],
    env: { TRUSTED_PROXIES: '127.0.0.1' },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Voir vitest.integration.config.ts : les suites d'intégration partagent Redis et la base.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.ts'],
    },
  },
});
