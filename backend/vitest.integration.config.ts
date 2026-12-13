import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    // Postgres, Redis et bucket média joignables avant le premier test (#373).
    globalSetup: ['./tests/integration/setup.ts'],
    // Le pair local injecté par testRequest est un proxy approuvé en test :
    // x-forwarded-for (unique par scénario) est alors pris en compte (#373).
    env: { TRUSTED_PROXIES: '127.0.0.1' },
    testTimeout: 20_000,
    hookTimeout: 20_000,
    // Les fichiers partagent un seul Redis et une seule base, et plusieurs font redis.flushall() : exécutés en parallèle
    // ils effacent les sessions les uns des autres (401 aléatoires). On les exécute donc un par un.
    fileParallelism: false,
  },
});
