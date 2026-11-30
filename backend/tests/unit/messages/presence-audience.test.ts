import { describe, expect, it } from 'vitest';
import { filterPresenceAudience, PRESENCE_AUDIENCE_LIMIT } from '../../../src/modules/messages/presence-audience.policy';

describe('#172 — destinataires de la présence en ligne', () => {
  it('garde les interlocuteurs, sans doublon ni la personne elle-même', () => {
    expect(filterPresenceAudience('me', ['a', 'b', 'a', 'me', ''], new Set())).toEqual(['a', 'b']);
  });

  it('exclut toute personne bloquée, dans un sens ou dans l’autre', () => {
    expect(filterPresenceAudience('me', ['a', 'b', 'c'], new Set(['b']))).toEqual(['a', 'c']);
  });

  it('personne à prévenir sans conversation : aucun destinataire (plus de diffusion globale)', () => {
    expect(filterPresenceAudience('me', [], new Set())).toEqual([]);
  });

  it('borne le nombre de destinataires', () => {
    const many = Array.from({ length: PRESENCE_AUDIENCE_LIMIT + 50 }, (_, i) => `u${i}`);
    expect(filterPresenceAudience('me', many, new Set())).toHaveLength(PRESENCE_AUDIENCE_LIMIT);
  });
});
