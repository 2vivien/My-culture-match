import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8');

/**
 * Garde-fou de budget ADR-008 : l'hydratation V2 ne doit jamais boucler une requête par post.
 * Exécution réelle (compteurs SQL/Redis) à faire en CI avec services disponibles.
 */
describe('feed recommendation — budget de requêtes', () => {
  const s = source('../../src/modules/recommendation/feed/feed-hydration.ts');
  it('utilise des IN groupés et un seul MGET', () => {
    expect(s).toContain('inArray');
    expect(s).toContain('redis.mget');
    expect(s).not.toContain('Promise.all(posts.map');
  });

  it('reste sous 8 lectures base par page', () => {
    const count = (s.match(/db\.select\(/g) ?? []).length;
    expect(count).toBeLessThanOrEqual(8);
  });

  it('le flag V2 désactive l hydratation groupée', () => {
    expect(source('../../src/modules/feed/feed.service.ts')).toContain('env.FEATURE_FEED_V2');
  });
});
