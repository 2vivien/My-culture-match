import { describe, expect, it } from 'vitest';
import { counterpartsBlockedWith } from '../../../src/modules/love/love.blocks';

describe('counterpartsBlockedWith — blocages dans les deux sens', () => {
  it('exclut la personne qui bloque et celle qui est bloquée', () => {
    const rows = [
      { blockerId: 'me', blockedId: 'a' },
      { blockerId: 'b', blockedId: 'me' },
      { blockerId: 'a', blockedId: 'c' },
    ];
    expect([...counterpartsBlockedWith('me', rows)].sort()).toEqual(['a', 'b']);
  });

  it('gère blocages réciproques, doublons et liste vide', () => {
    expect([...counterpartsBlockedWith('me', [
      { blockerId: 'me', blockedId: 'a' },
      { blockerId: 'a', blockedId: 'me' },
      { blockerId: 'me', blockedId: 'a' },
    ])]).toEqual(['a']);
    expect([...counterpartsBlockedWith('me', [])]).toEqual([]);
  });
});
