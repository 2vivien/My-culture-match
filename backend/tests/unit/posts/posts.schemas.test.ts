import { describe, expect, it } from 'vitest';
import { createPostSchema, updatePostSchema } from '../../../src/modules/posts/posts.schemas';

describe('Community V2 — validation Zod par type de post', () => {
  it('accepte un sondage valide (question + 2-6 options)', () => {
    const r = createPostSchema.safeParse({
      type: 'poll',
      pollQuestion: 'Quelle est ta culture préférée ?',
      pollOptions: ['A', 'B', 'C'],
    });
    expect(r.success).toBe(true);
  });

  it('rejette un sondage sans question', () => {
    const r = createPostSchema.safeParse({ type: 'poll', pollOptions: ['A', 'B'] });
    expect(r.success).toBe(false);
  });

  it('rejette un sondage avec moins de 2 options', () => {
    const r = createPostSchema.safeParse({ type: 'poll', pollQuestion: 'Q ?', pollOptions: ['A'] });
    expect(r.success).toBe(false);
  });

  it('rejette les options dupliquées, même avec une casse différente', () => {
    const r = createPostSchema.safeParse({
      type: 'poll',
      pollQuestion: 'Q ?',
      pollOptions: ['Japon', 'japon', 'Brésil'],
    });
    expect(r.success).toBe(false);
  });

  it('rejette un sondage avec plus de 6 options', () => {
    const r = createPostSchema.safeParse({
      type: 'poll',
      pollQuestion: 'Q ?',
      pollOptions: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
    });
    expect(r.success).toBe(false);
  });

  it.each(['discussion', 'story', 'recommendation'])('exige un contenu pour le type %s', (type) => {
    expect(createPostSchema.safeParse({ type }).success).toBe(false);
    expect(createPostSchema.safeParse({ type, body: 'Contenu de publication' }).success).toBe(true);
  });

  it('rejette les options dupliquées lors de la modification d’un sondage', () => {
    const r = updatePostSchema.safeParse({ pollOptions: ['Japon', 'japon'] });
    expect(r.success).toBe(false);
  });

  it('exige un contenu pour une question', () => {
    const r = createPostSchema.safeParse({ type: 'question' });
    expect(r.success).toBe(false);
    const r2 = createPostSchema.safeParse({ type: 'question', body: 'Pourquoi ?' });
    expect(r2.success).toBe(true);
  });

  it('exige un titre pour une annonce', () => {
    const r = createPostSchema.safeParse({ type: 'announcement' });
    expect(r.success).toBe(false);
    const r2 = createPostSchema.safeParse({ type: 'announcement', title: 'Annonce' });
    expect(r2.success).toBe(true);
  });

  it('exige une URL ou un contenu pour une ressource', () => {
    const r = createPostSchema.safeParse({ type: 'resource' });
    expect(r.success).toBe(false);
    const r2 = createPostSchema.safeParse({ type: 'resource', linkUrl: 'https://example.com' });
    expect(r2.success).toBe(true);
  });

  it('conserve la validation Repost (originalPostId requis)', () => {
    const r = createPostSchema.safeParse({ type: 'Repost' });
    expect(r.success).toBe(false);
    const r2 = createPostSchema.safeParse({ type: 'Repost', originalPostId: 'p1' });
    expect(r2.success).toBe(true);
  });
});