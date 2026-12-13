import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { testRequest } from './helpers/request';
import { db, schema } from '../../src/infrastructure/database';
import { redis } from '../../src/infrastructure/redis';
import { closeFeedFanoutQueue } from '../../src/modules/feed/feed.queue';
import { closeSearchQueue } from '../../src/modules/search/search.queue';
import { closeEmbeddingQueue } from '../../src/modules/culture-engine/embedding.queue';
import { closeCountersFlushQueue } from '../../src/modules/feed/counters.queue';
import { closeModerationQueue } from '../../src/modules/moderation/moderation.queue';
import { closeCultureEngineQueue } from '../../src/modules/culture-engine/batch.queue';

/**
 * Métriques Love (L8) — test d'intégration ÉCRIT MAIS NON EXÉCUTÉ (Docker indisponible à la rédaction).
 * Vérifie : accès réservé aux admins, forme agrégée de la réponse, absence d'identifiants.
 */
const app = createApp();
const unique = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;

async function onboardUser(prefix: string): Promise<{ token: string; userId: string }> {
  const email = `${prefix}-${unique()}@example.com`;
  const ip = `10.41.${Math.floor(Math.random() * 200)}.1`;
  await testRequest(app, '/api/auth/send-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email }) });
  const raw = await redis.get(`otp:${email}`);
  const code = (JSON.parse(raw ?? '{}') as { code: string }).code;
  const verify = await testRequest(app, '/api/auth/verify-otp', { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': ip }, body: JSON.stringify({ email, code }) });
  const { token } = (await verify.json()) as { token: string };
  await testRequest(app, '/api/onboarding', {
    method: 'POST',
    headers: { 'content-type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ email, name: 'Awa', username: `awa${unique()}`, avatarSeed: 'seed', gender: 'female', seeking: 'friendship', birthdate: '1995-06-15', roots: { country: 'Bénin', region: 'Atlantique', ethnicity: 'Fon', village: 'Abomey' }, languages: ['fr', 'fon'], intention: 'dating', acceptedTermsAt: new Date().toISOString() }),
  });
  const me = await testRequest(app, '/api/users/me', { headers: { Authorization: `Bearer ${token}` } });
  return { token, userId: ((await me.json()) as { id: string }).id };
}

const authed = (token: string) => ({ headers: { Authorization: `Bearer ${token}` } });

beforeAll(async () => { await redis.flushall(); });
afterAll(async () => {
  await redis.flushall();
  await Promise.allSettled([closeSearchQueue(), closeEmbeddingQueue(), closeCountersFlushQueue(), closeFeedFanoutQueue(), closeModerationQueue(), closeCultureEngineQueue()]);
});

describe('GET /api/admin/love/metrics', () => {
  it('refuse un utilisateur non-admin', async () => {
    const user = await onboardUser('lmu');
    const res = await testRequest(app, '/api/admin/love/metrics', authed(user.token));
    expect(res.status).toBe(403);
  });

  it('renvoie un entonnoir agrégé sans identifiant', async () => {
    const admin = await onboardUser('lma');
    await db.update(schema.users).set({ role: 'admin' }).where(eq(schema.users.id, admin.userId));
    const res = await testRequest(app, '/api/admin/love/metrics', authed(admin.token));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { funnel: Record<string, number | null> };
    for (const key of ['questionnairesCompleted', 'requestsSent', 'requestsAccepted', 'requestsDeclined', 'requestsExpired', 'matches']) {
      expect(typeof body.funnel[key]).toBe('number');
    }
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain(admin.userId);
  });
});

describe('#350-c : pilotage du matching', () => {
  it('agrège recherches vides, rendu, vue et acceptation par rang, sans identifiant', async () => {
    const admin = await onboardUser('lmc-a');
    await db.update(schema.users).set({ role: 'admin' }).where(eq(schema.users.id, admin.userId));
    const viewer = await onboardUser('lmc-v');
    const c1 = await onboardUser('lmc-1');
    const c2 = await onboardUser('lmc-2');
    const before = (await (await testRequest(app, '/api/admin/love/metrics?days=1', authed(admin.token))).json()) as { matching: Record<string, unknown> & { byRank: Array<Record<string, number | string | null>>; searches: { executed: number; empty: number } } };

    const now = new Date();
    const [snap] = await db.insert(schema.matchingSnapshots).values({
      userId: viewer.userId, source: 'conversation', status: 'executed', criteria: {}, criteriaHash: 'h', algorithmVersion: 'love-v2',
      resultCount: 2, executedAt: now, expiresAt: new Date(now.getTime() + 86_400_000),
    }).returning();
    await db.insert(schema.matchingSnapshots).values({
      userId: viewer.userId, source: 'conversation', status: 'executed', criteria: {}, criteriaHash: 'h', algorithmVersion: 'love-v2',
      resultCount: 0, executedAt: now, expiresAt: new Date(now.getTime() + 86_400_000),
    });
    await db.insert(schema.matchingSnapshotItems).values([
      { snapshotId: snap!.id, rank: 1, candidateId: c1.userId, reasons: [] },
      { snapshotId: snap!.id, rank: 2, candidateId: c2.userId, reasons: [] },
    ]);
    const ev = (candidateId: string, rank: number, event: 'ui_rendered' | 'seen' | 'accept', reportedBy: 'client' | 'server') => ({
      userId: viewer.userId, snapshotId: snap!.id, candidateId, rank, event, source: 'ui' as const, reportedBy, idempotencyKey: `${event}:${snap!.id}:${candidateId}`,
    });
    await db.insert(schema.matchingFeedbackEvents).values([
      ev(c1.userId, 1, 'ui_rendered', 'client'), ev(c2.userId, 2, 'ui_rendered', 'client'), ev(c1.userId, 1, 'seen', 'client'), ev(c1.userId, 1, 'accept', 'server'),
    ]);

    const res = await testRequest(app, '/api/admin/love/metrics?days=1', authed(admin.token));
    expect(res.status).toBe(200);
    const body = (await res.json()) as typeof before & { errors: { engine: number; ai: Record<string, number> } };
    const rank = (b: typeof before, r: string) => b.matching.byRank.find((x) => x.rank === r) ?? { returned: 0, rendered: 0, seen: 0, accepted: 0 };
    expect(body.matching.searches.executed - before.matching.searches.executed).toBe(2);
    expect(body.matching.searches.empty - before.matching.searches.empty).toBe(1);
    for (const [r, delta] of [['1', { returned: 1, rendered: 1, seen: 1, accepted: 1 }], ['2', { returned: 1, rendered: 1, seen: 0, accepted: 0 }]] as const) {
      for (const [k, v] of Object.entries(delta)) expect(Number(rank(body, r)[k]) - Number(rank(before, r)[k])).toBe(v);
    }
    expect(typeof body.errors.engine).toBe('number');
    const serialized = JSON.stringify(body);
    for (const id of [viewer.userId, c1.userId, c2.userId, snap!.id]) expect(serialized).not.toContain(id);
  });
});
