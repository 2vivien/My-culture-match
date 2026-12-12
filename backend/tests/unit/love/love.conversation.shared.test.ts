import { describe, expect, it } from 'vitest';
import { EMPTY_RESULTS_REPLY, replyForClarify, replyForOutcome } from '../../../src/modules/love/love.conversation.shared';

describe('#345 : textes de la conversation Love', () => {
  it('zéro résultat : état vide honnête, sans annonce de sélection', () => {
    expect(replyForOutcome(0)).toBe(EMPTY_RESULTS_REPLY);
    expect(replyForOutcome(0)).not.toMatch(/Voilà|sélection/);
  });

  it('le nombre annoncé est celui renvoyé par le moteur', () => {
    expect(replyForOutcome(1)).toContain('seul profil');
    expect(replyForOutcome(2)).toContain('2 profils');
    expect(replyForOutcome(4)).toContain('4 profils');
  });

  it('la clarification ne promet aucune sélection', () => {
    for (const missing of [['gender'], ['age'], ['goal'], []]) {
      expect(replyForClarify(missing)).not.toMatch(/sélection|Voilà/);
    }
  });
});
