import { describe, it, expect } from 'vitest';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { DEFAULT_COMMUNITY_CONFIG as C } from '../../src/modules/recommendation/config/community.config';

const app = createApp();

/**
 * Garde-fou de budget : Explore V2 = ≤5 SQL groupées + 1 MGET visiteurs.
 * Les compteurs sont vérifiables par espionnage du client dans un run CI avec services réels.
 */
describe('explore community — contrat HTTP et budget', () => {
  it('GET /api/explore exige une session et garde le format d erreur', async () => {
    const res = await testRequest(app, '/api/explore');
    expect(res.status).toBe(401);
    const body = await res.json() as { error?: { code?: string; message?: string } };
    expect(body.error?.code).toBeTruthy();
    expect(body.error?.message).toBeTruthy();
  });

  it('POST feedback exige une session', async () => {
    const res = await testRequest(app, '/api/explore/tribes/t1/feedback', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'hide' }),
    });
    expect(res.status).toBe(401);
  });

  it('les budgets de la conception sont inchangés', () => {
    expect(C.feedCandidates).toBe(100);
    expect(C.feedPageLimit).toBe(30);
    expect(C.quota).toEqual({ topic: 3, culture: 2, owner: 1, joined: 2 });
    expect(C.explorationSlots).toBe(2);
    expect(C).not.toHaveProperty('flags');
  });
});
