import { describe, expect, it } from 'vitest';
import { POST_TYPES } from '../../../src/modules/posts/posts.schemas';

describe('Community V2 — types de publications', () => {
  it.each([
    'discussion',
    'question',
    'story',
    'recommendation',
    'resource',
    'announcement',
    'poll',
  ] as const)('reconnaît le type métier %s', (type) => {
    expect(POST_TYPES).toContain(type);
  });

  it.each(['Text', 'Images', 'Link', 'Repost'] as const)(
    'conserve le type historique %s pour la rétrocompatibilité',
    (type) => {
      expect(POST_TYPES).toContain(type);
    },
  );
});
