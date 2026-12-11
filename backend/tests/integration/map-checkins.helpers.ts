import { expect } from 'vitest';
import { createApp } from '../../src/app';
import { db, schema } from '../../src/infrastructure/database';
import { createSession } from '../../src/modules/auth/session.service';
import { snapCheckinCoordinate } from '../../src/modules/location/map-checkins.schemas';
import type { CheckinDto } from '../../src/modules/location/map-checkins.policy';

export const app = createApp();
const uniq = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`;
export interface TestUser { id: string; name: string; token: string }

/** Comptes créés en base + session signée (même montage que people-nearby-matrix). */
export async function makeUser(prefix: string): Promise<TestUser> {
  const tag = `${prefix}${uniq()}`;
  const [u] = await db.insert(schema.users).values({
    email: `${tag}@example.com`, name: tag, username: tag, avatarSeed: 'seed',
    profileCompleted: true, acceptedTermsAt: new Date(),
  }).returning({ id: schema.users.id, name: schema.users.name });
  return { id: u!.id, name: u!.name, token: await createSession(u!.id) };
}

export const auth = (token: string) => ({ 'content-type': 'application/json', Authorization: `Bearer ${token}` });
export const call = (token: string, method: string, path: string, body?: unknown) =>
  app.request(path, { method, headers: auth(token), ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const SUBMITTED = { latitude: 6.3711, longitude: 2.4187 };
export const SNAPPED = {
  latitude: snapCheckinCoordinate(SUBMITTED.latitude),
  longitude: snapCheckinCoordinate(SUBMITTED.longitude),
};
export const MOVED = { latitude: 6.3811, longitude: 2.4287 };
export const FAR = { latitude: 7.5, longitude: 2.4 };

export const publish = (u: TestUser, body: Record<string, unknown> = {}) =>
  call(u.token, 'POST', '/api/location/checkins', { ...SUBMITTED, visibility: 'mutual_friends', ...body });
export const zone = (u: TestUser, center = SNAPPED, radiusKm?: number) =>
  call(u.token, 'GET', `/api/location/checkins?lat=${center.latitude}&lon=${center.longitude}${radiusKm === undefined ? '' : `&radiusKm=${radiusKm}`}`);
export const mine = async (u: TestUser): Promise<CheckinDto | null> => {
  const res = await call(u.token, 'GET', '/api/location/checkins/me');
  expect(res.status).toBe(200);
  return ((await res.json()) as { checkin: CheckinDto | null }).checkin;
};
export async function visible(u: TestUser, center = SNAPPED, radiusKm?: number): Promise<CheckinDto[]> {
  const res = await zone(u, center, radiusKm);
  expect(res.status).toBe(200);
  return ((await res.json()) as { checkins: CheckinDto[] }).checkins;
}
export async function befriend(a: TestUser, b: TestUser): Promise<void> {
  expect((await call(a.token, 'POST', `/api/users/${b.id}/follow`)).status).toBe(200);
  expect((await call(b.token, 'POST', `/api/users/${a.id}/follow`)).status).toBe(200);
}
