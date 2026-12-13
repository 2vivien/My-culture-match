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
      'src/modules/love/love.criteria.ts',
      // #348 : l'extracteur d'intention et l'infrastructure LLM font partie de la zone.
      'src/modules/agent/intent-extractor.ts',
      // #349-b : l'extracteur d'onboarding propose, il n'écrit jamais le profil.
      'src/modules/agent/onboarding-extractor.ts',
      // #349-d : l'assistant de messagerie n'envoie rien et ne touche pas au moteur.
      'src/modules/agent/messaging-assistant.ts',
      'src/infrastructure/ai/**/*.ts',
    ],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [{
          group: [
            './love.search', './love.ranking', './love.retrieval', './love.rerank', './love.candidates',
            './love.service', './love.swipe', './love.requests', './love.search-confirm', './love.snapshots', './love.actions',
            './legacy/*', '../culture-engine/scoring',
            '**/love/love.search', '**/love/love.ranking', '**/love/love.retrieval', '**/love/love.rerank', '**/love/love.candidates',
            '**/love/love.service', '**/love/love.swipe', '**/love/love.requests', '**/love/love.search-confirm', '**/love/love.snapshots', '**/love/love.actions',
            '**/love/legacy/*', '**/culture-engine/scoring',
            '**/onboarding/onboarding.service', '**/messages/messages.service',
          ],
          allowTypeImports: true,
          message: 'Zone LLM (#345) : le moteur Love et les actions ne sont appelables que depuis les routes, jamais depuis la conversation ou le parseur ; l’onboarding ne s’écrit que par sa route (#349).',
        }],
      }],
    },
  },
);
