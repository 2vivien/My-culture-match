/**
 * #345 — Barrière d'architecture : la zone LLM (conversation, parseur, jeton de proposition)
 * ne peut atteindre le moteur de recommandation ni les actions, même indirectement.
 * Le test parcourt le graphe des imports d'exécution (les `import type` sont ignorés,
 * ils disparaissent à la compilation) depuis chaque racine de la zone LLM.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = resolve(__dirname, '../../../src');
const love = (f: string) => resolve(SRC, 'modules/love', f);

/** Zone LLM : ce qui lit le texte de l'utilisateur ou parle au modèle. */
const LLM_ZONE = [
  'love.ai.ts', 'love.conversation.ts', 'love.conversation.v2.ts', 'love.conversation.legacy.ts',
  'love.conversation.shared.ts', 'love.search-confirmation.ts', 'love.criteria.ts',
].map(love).concat(
  // #348 : extracteur d'intention et adaptateurs LLM.
  resolve(SRC, 'modules/agent/intent-extractor.ts'),
  // #349-b : propose des valeurs d'onboarding, n'écrit jamais le profil.
  resolve(SRC, 'modules/agent/onboarding-extractor.ts'),
  // #349-d : l'assistant de messagerie ne peut ni envoyer un message ni chercher un profil.
  resolve(SRC, 'modules/agent/messaging-assistant.ts'),
  resolve(SRC, 'infrastructure/ai/config.ts'),
  resolve(SRC, 'infrastructure/ai/openai-compatible.ts'),
  resolve(SRC, 'infrastructure/ai/anthropic.ts'),
  resolve(SRC, 'infrastructure/ai/structured-llm.ts'),
  // #349-c : voix (transcription et synthèse), déjà couvertes par la règle ESLint infrastructure/ai/**.
  resolve(SRC, 'infrastructure/ai/speech-config.ts'),
  resolve(SRC, 'infrastructure/ai/stt/openai-compatible.ts'),
  resolve(SRC, 'infrastructure/ai/tts/openai-compatible.ts'),
);

/** Moteur, classement et actions : seule autorité de recommandation. */
const FORBIDDEN = [
  'love.search.ts', 'love.ranking.ts', 'love.retrieval.ts', 'love.rerank.ts', 'love.candidates.ts',
  'love.service.ts', 'love.swipe.ts', 'love.requests.ts', 'love.search-confirm.ts', 'love.snapshots.ts', 'love.actions.ts',
  'legacy/love-legacy.search.ts', 'legacy/love-legacy.candidates.ts',
].map(love).concat(
  resolve(SRC, 'modules/culture-engine/scoring.ts'),
  // #349-b : seule la route d'onboarding écrit le profil (la conversation Love peut le lire).
  resolve(SRC, 'modules/onboarding/onboarding.service.ts'),
  // #349-d : seule la messagerie elle-même écrit dans `messages`.
  resolve(SRC, 'modules/messages/messages.service.ts'),
);

const IMPORT_RE = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'";]*?\s+from\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g;

function runtimeImports(file: string): string[] {
  const code = readFileSync(file, 'utf8');
  const out: string[] = [];
  for (const m of code.matchAll(IMPORT_RE)) {
    const typeOnly = Boolean(m[2]);
    const spec = m[3] ?? m[4];
    if (!spec || typeOnly || !spec.startsWith('.')) continue;
    const base = resolve(dirname(file), spec);
    const target = [`${base}.ts`, `${base}/index.ts`, base].find((p) => existsSync(p) && p.endsWith('.ts'));
    if (target) out.push(target);
  }
  return out;
}

/** Chemin d'import le plus court vers un module interdit, ou null. */
function forbiddenPath(root: string): string[] | null {
  const seen = new Set([root]);
  const queue: string[][] = [[root]];
  while (queue.length) {
    const path = queue.shift()!;
    for (const next of runtimeImports(path.at(-1)!)) {
      if (FORBIDDEN.includes(next)) return [...path, next];
      if (!seen.has(next)) { seen.add(next); queue.push([...path, next]); }
    }
  }
  return null;
}

describe('#345 : la zone LLM n’atteint jamais le moteur de recommandation', () => {
  it.each(LLM_ZONE.map((f) => [relative(SRC, f), f]))('%s', (_name, file) => {
    expect(existsSync(file)).toBe(true);
    const path = forbiddenPath(file);
    expect(path?.map((p) => relative(SRC, p)).join(' → ') ?? null).toBeNull();
  });

  it('le détecteur voit bien un import interdit (contrôle du test lui-même)', () => {
    expect(forbiddenPath(love('love.search-confirm.ts'))).not.toBeNull();
  });
});
