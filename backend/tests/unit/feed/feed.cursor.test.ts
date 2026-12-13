import { describe, expect, it } from 'vitest';
import {
  compareIdDesc,
  decodeFeedCursor,
  encodeFeedCursor,
  isAfterCursor,
  pageAfterCursor,
} from '../../../src/modules/feed/feed.cursor';
import { filterFeedCandidates } from '../../../src/modules/feed/feed.contract';
import { sortHot } from '../../../src/modules/feed/feed.home';

const item = (id: string, key: number) => ({ id, key });

describe('feed.cursor — encodage', () => {
  it('round-trip encode/decode conserve clé, départage temporel et id', () => {
    expect(decodeFeedCursor(encodeFeedCursor({ k: 42.5, t: 1700000000000, id: 'post-1' })))
      .toEqual({ k: 42.5, t: 1700000000000, id: 'post-1' });
    expect(decodeFeedCursor(encodeFeedCursor({ k: 7, id: 'post-2' }))).toEqual({ k: 7, id: 'post-2' });
  });

  it('curseur absent, malformé ou ancien offset numérique → null (première page)', () => {
    expect(decodeFeedCursor(undefined)).toBeNull();
    expect(decodeFeedCursor(null)).toBeNull();
    expect(decodeFeedCursor('')).toBeNull();
    expect(decodeFeedCursor('30')).toBeNull();
    expect(decodeFeedCursor('!!!pas-base64!!!')).toBeNull();
    expect(decodeFeedCursor(Buffer.from('{"k":"x","id":"a"}').toString('base64url'))).toBeNull();
    expect(decodeFeedCursor(Buffer.from('{"k":1,"id":""}').toString('base64url'))).toBeNull();
  });
});

describe('feed.cursor — ordre total déterministe', () => {
  it('compareIdDesc ordonne par points de code, indépendamment de la locale', () => {
    expect(compareIdDesc('b', 'a')).toBeLessThan(0);
    expect(compareIdDesc('a', 'b')).toBeGreaterThan(0);
    expect(compareIdDesc('a', 'a')).toBe(0);
  });

  it('isAfterCursor : strictement après dans l’ordre décroissant, égalité exclue', () => {
    const cursor = { k: 10, id: 'm' };
    expect(isAfterCursor(11, 'a', cursor)).toBe(false);
    expect(isAfterCursor(9, 'z', cursor)).toBe(true);
    expect(isAfterCursor(10, 'n', cursor)).toBe(false);
    expect(isAfterCursor(10, 'l', cursor)).toBe(true);
    expect(isAfterCursor(10, 'm', cursor)).toBe(false);
    expect(isAfterCursor(10, 'm', null)).toBe(true);
  });

  it('sortHot départage les ex æquo parfaits par id décroissant', () => {
    const t = new Date(Date.UTC(2026, 10, 27));
    const out = sortHot([
      { id: 'a', score: 5, createdAt: t },
      { id: 'c', score: 5, createdAt: t },
      { id: 'b', score: 5, createdAt: t },
    ]);
    expect(out.map((p) => p.id)).toEqual(['c', 'b', 'a']);
  });
});

describe('feed.cursor — pagination par pages', () => {
  it('insertion concurrente en tête entre deux pages : aucun doublon, aucun oubli', () => {
    const page1List = [item('c', 30), item('b', 20), item('a', 10)];
    const page1 = pageAfterCursor(page1List, null, 2);
    expect(page1.items.map((i) => i.id)).toEqual(['c', 'b']);
    expect(page1.nextCursor).not.toBeNull();

    // Un nouveau post arrive en tête avant la page suivante.
    const grown = [item('z', 40), ...page1List];
    const page2 = pageAfterCursor(grown, decodeFeedCursor(page1.nextCursor), 2);
    expect(page2.items.map((i) => i.id)).toEqual(['a']);
    expect(page2.nextCursor).toBeNull();
  });

  it('égalités de clé : départage par id décroissant sans perte ni répétition', () => {
    const list = [item('c', 10), item('b', 10), item('a', 10), item('d', 5)];
    const p1 = pageAfterCursor(list, null, 2);
    expect(p1.items.map((i) => i.id)).toEqual(['c', 'b']);
    const p2 = pageAfterCursor(list, decodeFeedCursor(p1.nextCursor), 2);
    expect(p2.items.map((i) => i.id)).toEqual(['a', 'd']);
    expect(p2.nextCursor).toBeNull();
  });

  it('page vide au-delà de la fin : items [] et nextCursor null', () => {
    const list = [item('b', 20), item('a', 10)];
    const end = encodeFeedCursor({ k: 10, id: 'a' });
    const page = pageAfterCursor(list, decodeFeedCursor(end), 5);
    expect(page.items).toEqual([]);
    expect(page.nextCursor).toBeNull();
  });

  it('liste pré-filtrée (bloqués/vus) : le curseur ne ressuscite aucun item filtré', () => {
    const posts = [
      { id: 'p3', key: 30, author: { id: 'a3' } },
      { id: 'p2', key: 20, author: { id: 'bad' } },
      { id: 'p1', key: 10, author: { id: 'a1' } },
      { id: 'p0', key: 5, author: { id: 'viewer' } },
    ];
    const visible = filterFeedCandidates(posts, new Set(['bad']), 'viewer', new Set(['p3']));
    const sorted = visible.sort((a, b) => b.key - a.key);
    expect(sorted.map((p) => p.id)).toEqual(['p1']);

    // Curseur émis avant le filtrage « vu » de p3 : la page suivante ne le répète pas.
    const page = pageAfterCursor(sorted, { k: 30, id: 'p3' }, 5);
    expect(page.items.map((p) => p.id)).toEqual(['p1']);
    expect(page.nextCursor).toBeNull();
  });
});
