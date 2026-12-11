import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ record: vi.fn(), rateLimit: vi.fn(), captureError: vi.fn(), error: vi.fn() }));
vi.mock('../../../src/modules/auth/require-auth', () => ({
  requireAuth: async (c: import('hono').Context, next: import('hono').Next) => {
    c.set('auth', { userId: 'u1', email: 'u1@example.com' });
    await next();
  },
}));
vi.mock('../../../src/shared/utils/rate-limit', () => ({ rateLimitHit: h.rateLimit }));
vi.mock('../../../src/modules/analytics/product-events.service', () => ({ recordProductEvent: h.record }));
vi.mock('../../../src/infrastructure/monitoring/sentry', () => ({ captureError: h.captureError }));
vi.mock('../../../src/middleware/logger', () => ({ logger: { error: h.error, warn: vi.fn() } }));

import { productEventsRoutes } from '../../../src/modules/analytics/product-events.routes';
import { errorHandler } from '../../../src/middleware/error-handler';

const app = new Hono();
app.route('/api', productEventsRoutes);
app.onError(errorHandler);

const post = (body: unknown) => app.request('/api/analytics/event', {
  method: 'POST',
  headers: { 'content-type': 'application/json', Authorization: 'Bearer test' },
  body: JSON.stringify(body),
});

beforeEach(() => {
  vi.resetAllMocks();
  h.rateLimit.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
});

describe('POST /api/analytics/event — frontière client/serveur', () => {
  it('rejette un événement server-only falsifié par le client', async () => {
    const res = await post({ event: 'love_like', properties: {} });
    expect(res.status).toBe(400);
    expect((await res.json() as { error: { code: string } }).error.code).toBe('PRODUCT_EVENT_SERVER_ONLY');
    expect(h.record).not.toHaveBeenCalled();
  });

  it('rejette aussi follow_sent / impression / onboarding_completed', async () => {
    for (const event of ['follow_sent', 'impression', 'onboarding_completed', 'love_request_accepted',
      'follow_declined', 'love_request_declined']) {
      const res = await post({ event, properties: {} });
      expect(res.status).toBe(400);
      expect((await res.json() as { error: { code: string } }).error.code).toBe('PRODUCT_EVENT_SERVER_ONLY');
    }
    expect(h.record).not.toHaveBeenCalled();
  });

  it('conserve le rejet 400 des événements hors taxonomie', async () => {
    const res = await post({ event: 'connection_sent', properties: {} });
    // zValidator garde son format d'erreur actuel (400) : seul le statut est garanti ici.
    expect(res.status).toBe(400);
    expect(h.record).not.toHaveBeenCalled();
  });

  it('applique toujours le rate-limit avant l\'écriture', async () => {
    h.rateLimit.mockResolvedValueOnce({ allowed: false, retryAfterSeconds: 12 });
    const res = await post({ event: 'love_like' });
    expect(res.status).toBe(429);
    expect(h.record).not.toHaveBeenCalled();
  });
});
