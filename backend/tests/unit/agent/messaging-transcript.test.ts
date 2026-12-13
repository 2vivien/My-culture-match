/** Revue #345–350 (M4) — l'extrait envoyé au modèle ne contient ni nom ni identifiant des autres. */
import { describe, expect, it } from 'vitest';
import { buildTranscript } from '../../../src/modules/agent/messaging-turn';

describe('buildTranscript', () => {
  it('pseudonymise les autres participants dans l’ordre d’apparition, garde « Moi », ignore les médias', () => {
    const out = buildTranscript([
      { senderId: 'bob-id', type: 'text', text: 'Salut' },
      { senderId: 'me', type: 'text', text: 'Bonjour' },
      { senderId: 'carol-id', type: 'image', text: null },
      { senderId: 'carol-id', type: 'text', text: 'Samedi ?' },
      { senderId: 'bob-id', type: 'text', text: 'Oui' },
    ], 'me');
    expect(out).toBe('Participant 1 : Salut\nMoi : Bonjour\nParticipant 2 : Samedi ?\nParticipant 1 : Oui');
    expect(out).not.toMatch(/bob|carol/);
  });
});
