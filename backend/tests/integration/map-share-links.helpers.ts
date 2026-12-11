import { createHash } from 'node:crypto';
import { expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { createApp } from '../../src/app';
import { db, schema } from '../../src/infrastructure/database';
import { createSession } from '../../src/modules/auth/session.service';
import { mapShareLinks } from '../../src/modules/location/location.schema';
import { resetRateLimit } from '../../src/shared/utils/rate-limit';

export const app = createApp();
const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
export interface TestUser { id: string; name: string; token: string }

/** Comptes créés en base + session signée (même montage que map-checkins.helpers). */
export async function makeUser(prefix: string): Promise<TestUser> {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: tag, username: tag, avatar: `${tag}.png`,
    avatarSeed: 'seed', profileCompleted: true, acceptedTermsAt: new Date(),
  }).returning({ id: schema.users.id, name: schema.users.name });
  return { id: u!.id, name: u!.name, token: await createSession(u!.id) };
}

export const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
export const call = (token: string, method: string, path: string, body?: unknown) =>
  app.request(path, { method, headers: auth(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const POINT = { latitude: 6.3711, longitude: 2.4187 };
export const create = (u: TestUser, body: Record<string, unknown> = {}) =>
  call(u.token, 'POST', '/api/map/share-links', { ...POINT, ...body });
/** Consultation publique : aucun cookie, aucune session. */
export const read = (token: string) => app.request(`/api/map/share/${encodeURIComponent(token)}`);
export const hash = (token: string) => createHash('sha256').update(token).digest('hex');
export const rowFor = async (id: string) =>
  (await db.select().from(mapShareLinks).where(eq(mapShareLinks.id, id)).limit(1))[0];

// app.request() n'a pas de pair TCP de confiance : clientIpFrom() résout l'IP en « unknown ».
export const resetPublicRateLimit = () => resetRateLimit('map-share:read:unknown');

export function expectSecurityHeaders(res: Response): void {
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('referrer-policy')).toBe('no-referrer');
  expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow');
}
