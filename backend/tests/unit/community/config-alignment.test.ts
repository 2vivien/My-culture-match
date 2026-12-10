import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const source = (relative: string): string => readFileSync(new URL(relative, import.meta.url), 'utf8');

describe('flags — source unique (env au composition root, ADR-007)', () => {
  it('app.ts bascule Explore depuis env, pas depuis la config', () => {
    expect(source('../../../src/app.ts')).toContain('env.FEATURE_EXPLORE_V2');
  });

  it('feed.service bascule le signal depuis env et réutilise le map de follows', () => {
    const s = source('../../../src/modules/feed/feed.service.ts');
    expect(s).toContain('env.FEATURE_COMMUNITY_SIGNAL');
    // Le map de follows est réinjecté en V2 ; en legacy le signal communauté le charge lui-même.
    expect(s).toContain('v2 ? sharedTribesByTribe : undefined, enabled');
  });

  it('la config typée ne contient aucun flag', () => {
    expect(source('../../../src/modules/recommendation/config/community.config.ts')).not.toContain('flags');
  });

  it('le feed V2 lit son flag depuis env et plafonne le retrieval à 300', () => {
    expect(source('../../../src/modules/feed/feed.service.ts')).toContain('env.FEATURE_FEED_V2');
    expect(source('../../../src/modules/recommendation/config/feed.config.ts')).toContain('total: 300');
  });
});
