import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';

vi.mock('bullmq', async () => (await import('../helpers/bullmq-fake')).bullmqFake);
vi.mock('../../../src/config/env', () => ({ env: { REDIS_URL: 'redis://test' } }));

const h = vi.hoisted(() => ({
  logger: { info: vi.fn(), error: vi.fn() },
  redis: { scan: vi.fn(), ttl: vi.fn(), del: vi.fn() },
  db: { delete: vi.fn(), select: vi.fn(), execute: vi.fn() },
  warmSuggestions: vi.fn(),
  revealDue: vi.fn(),
}));
vi.mock('../../../src/middleware/logger', () => ({ logger: h.logger }));
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: h.db,
  schema: {
    sessions: { id: 'sessions.id', expiresAt: 'sessions.expiresAt' },
    users: { id: 'users.id', profileCompleted: 'users.profileCompleted' },
  },
}));
vi.mock('../../../src/modules/follows/follow-suggestion.cache', () => ({ warmFollowSuggestionsCache: h.warmSuggestions }));
vi.mock('../../../src/modules/temporal-messages/temporal-messages.service', () => ({ revealDueTemporalMessages: h.revealDue }));

import {
  cleanupAbuseEvents, cleanupExpiredSessions, cleanupLoveEvents, cleanupPresenceKeys, closeCronQueues, generateDailySuggestions, revealTemporalMessages,
  startCronWorkers,
} from '../../../src/modules/workers/crons';
import { fakeQueues, fakeWorkers } from '../helpers/bullmq-fake';

beforeEach(() => vi.clearAllMocks());

describe('cleanupPresenceKeys', () => {
  it('supprime uniquement les clés de présence sans TTL, sur toutes les pages du curseur', async () => {
    h.redis.scan
      .mockResolvedValueOnce(['7', ['presence:a', 'presence:b']])
      .mockResolvedValueOnce(['0', ['presence:c']]);
    h.redis.ttl.mockImplementation(async (k: string) => (k === 'presence:b' ? 120 : -1));
    await expect(cleanupPresenceKeys()).resolves.toBe(2);
    expect(h.redis.scan).toHaveBeenNthCalledWith(1, '0', 'MATCH', 'presence:*', 'COUNT', 100);
    expect(h.redis.scan).toHaveBeenNthCalledWith(2, '7', 'MATCH', 'presence:*', 'COUNT', 100);
    expect(h.redis.del.mock.calls.map((c) => c[0])).toEqual(['presence:a', 'presence:c']);
  });

  it('renvoie 0 quand aucune clé n’existe', async () => {
    h.redis.scan.mockResolvedValue(['0', []]);
    await expect(cleanupPresenceKeys()).resolves.toBe(0);
    expect(h.redis.del).not.toHaveBeenCalled();
  });
});

describe('cleanupExpiredSessions', () => {
  it('renvoie le nombre de sessions expirées purgées', async () => {
    h.db.delete.mockReturnValue(chain([{ id: 's1' }, { id: 's2' }]));
    await expect(cleanupExpiredSessions()).resolves.toBe(2);
  });
});

describe('generateDailySuggestions', () => {
  it('préchauffe le cache des profils complets et ignore ceux qui échouent', async () => {
    h.db.select.mockReturnValue(chain([{ id: 'u1' }, { id: 'u2' }, { id: 'u3' }]));
    h.warmSuggestions
      .mockResolvedValueOnce(3)
      .mockRejectedValueOnce(new Error('profil incomplet'))
      .mockResolvedValueOnce(1);
    await expect(generateDailySuggestions(50)).resolves.toBe(4);
    expect(h.warmSuggestions.mock.calls.map((c) => c[0])).toEqual(['u1', 'u2', 'u3']);
  });

  it('applique la limite demandée', async () => {
    const query = chain([]);
    h.db.select.mockReturnValue(query);
    await generateDailySuggestions(7);
    expect(query.args.limit).toEqual([7]);
  });
});

describe('revealTemporalMessages', () => {
  it('révèle jusqu’à 100 messages par passage', async () => {
    h.revealDue.mockResolvedValue(3);
    await expect(revealTemporalMessages()).resolves.toBe(3);
    expect(h.revealDue).toHaveBeenCalledWith(100);
  });
});

describe('purges de rétention (#369 : compteur `count` du driver, lots rattrapés)', () => {
  it('cleanupLoveEvents draine les lots pleins jusqu’au lot partiel', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 1000 }).mockResolvedValueOnce({ count: 5 });
    await expect(cleanupLoveEvents()).resolves.toBe(1005);
    expect(h.db.execute).toHaveBeenCalledTimes(2);
  });

  it('cleanupAbuseEvents renvoie le total supprimé', async () => {
    h.db.execute.mockResolvedValueOnce({ count: 3 });
    await expect(cleanupAbuseEvents()).resolves.toBe(3);
    expect(h.db.execute).toHaveBeenCalledTimes(1);
  });
});

describe('planification', () => {
  it('démarre un worker par tâche, planifie chaque cron une seule fois, et journalise les échecs', async () => {
    startCronWorkers();
    startCronWorkers(); // idempotent
    expect(fakeWorkers.map((w) => w.name).sort()).toEqual([
      'abuse-events.cleanup', 'agent-memory.retention', 'love-requests.expired-feedback', 'love-snapshots.retention', 'love.events.cleanup', 'map-checkins.cleanup', 'map-notes.cleanup', 'map-share-links.cleanup',
      'presence.cleanup', 'product-events.purge', 'session.cleanup', 'temporal-message.reveal', 'user.suggestions',
    ]);
    // #380 : rétention quotidienne des événements d'abus.
    expect(fakeQueues.find((q) => q.name === 'abuse-events.cleanup')!.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '30 5 * * *' } }));
    const loveCleanup = fakeQueues.find((q) => q.name === 'love.events.cleanup')!;
    expect(loveCleanup.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '0 5 * * *' } }));
    // #346 : rétention quotidienne de la mémoire agent et des snapshots Love.
    expect(fakeQueues.find((q) => q.name === 'agent-memory.retention')!.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '30 4 * * *' } }));
    expect(fakeQueues.find((q) => q.name === 'love-snapshots.retention')!.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '45 4 * * *' } }));
    // #350 : demandes expirées rattachées à leur snapshot.
    expect(fakeQueues.find((q) => q.name === 'love-requests.expired-feedback')!.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '15 5 * * *' } }));
    const notesCleanup = fakeQueues.find((q) => q.name === 'map-notes.cleanup')!;
    expect(notesCleanup.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '0 * * * *' } }));
    const shareCleanup = fakeQueues.find((q) => q.name === 'map-share-links.cleanup')!;
    expect(shareCleanup.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '0 * * * *' } }));

    const reveal = fakeQueues.find((q) => q.name === 'temporal-message.reveal')!;
    expect(reveal.add).toHaveBeenCalledWith('cron', {}, { repeat: { pattern: '* * * * *' }, jobId: 'cron-temporal-message.reveal' });
    const sessions = fakeQueues.find((q) => q.name === 'session.cleanup')!;
    expect(sessions.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '0 4 * * *' } }));
    const purge = fakeQueues.find((q) => q.name === 'product-events.purge')!;
    expect(purge.add).toHaveBeenCalledWith('cron', {}, expect.objectContaining({ repeat: { pattern: '0 6 * * *' } }));

    h.revealDue.mockResolvedValue(5);
    await fakeWorkers.find((w) => w.name === 'temporal-message.reveal')!.processor({});
    expect(h.logger.info).toHaveBeenCalledWith({ queue: 'temporal-message.reveal', result: 5 }, 'cron exécuté');

    fakeWorkers[0]!.handlers.failed!({ id: 'j9' }, new Error('boom'));
    expect(h.logger.error).toHaveBeenCalledWith({ jobId: 'j9', err: { message: 'boom' } }, expect.stringContaining('échoué'));
  });

  it('ferme les workers et les files sans lever d’erreur même si une fermeture échoue', async () => {
    startCronWorkers();
    fakeWorkers[0]!.close.mockRejectedValueOnce(new Error('déjà fermé'));
    await expect(closeCronQueues()).resolves.toBeUndefined();
    expect(fakeWorkers.every((w) => w.close.mock.calls.length > 0)).toBe(true);
    expect(fakeQueues.filter((q) => ['presence.cleanup', 'session.cleanup', 'user.suggestions', 'temporal-message.reveal'].includes(q.name)).every((q) => q.close.mock.calls.length > 0)).toBe(true);
  });
});
