// @ts-check
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: ['dist/**', 'node_modules/**', 'drizzle/**', 'coverage/**'],
  },
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'tests/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'warn',
    },
  },
  {
    // #345 — Zone LLM : la conversation et le parseur ne peuvent pas importer le moteur ni les
    // actions Love. Doublé par tests/unit/love/love.architecture.test.ts (imports transitifs).
    files: [
      'src/modules/love/love.ai.ts',
      'src/modules/love/love.conversation*.ts',
      'src/modules/love/love.search-confirmation.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [{
          group: [
            './love.search', './love.ranking', './love.retrieval', './love.rerank', './love.candidates',
            './love.service', './love.swipe', './love.requests', './love.search-confirm', './love.snapshots', './love.actions',
            './legacy/*', '../culture-engine/scoring',
          ],
          allowTypeImports: true,
          message: 'Zone LLM (#345) : le moteur Love et les actions ne sont appelables que depuis les routes, jamais depuis la conversation ou le parseur.',
        }],
      }],
    },
  },
);
