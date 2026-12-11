/** Requêtes Love reçues / accepter / refuser — extraction move-only depuis love.service. */
import { and, eq, gt, inArray, isNull } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { loveRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { canLikeForLoveBatch, viewableFieldsFor } from '../consent/consent.service';
import { blockedIds } from './legacy/love-legacy.shared';
import { LOVE_REQUEST_TTL_DAYS } from './love.config';
import { computeAge, maskForViewer } from './love.rules';
import { swipe } from './love.swipe';
import { recordProductEvent } from '../analytics/product-events.service';

export interface LoveRequestDto {
  userId: string; name: string; username: string; avatar: string | null; avatarSeed: string | null;
  glow: string | null; bio: string | null; country: string | null; location: string | null;
  age: number | null; matchScore: number; receivedAt: string;
}

export async function getIncomingLoveRequests(userId: string): Promise<{ requests: LoveRequestDto[] }> {
  const since = new Date(Date.now() - LOVE_REQUEST_TTL_DAYS * 86400_000);
  const incoming = await db.select({ fromId: schema.loveMatches.userId, matchScore: schema.loveMatches.matchScore, createdAt: schema.loveMatches.createdAt })
    .from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.candidateId, userId), eq(schema.loveMatches.action, 'like'), eq(schema.loveMatches.isMutual, false), gt(schema.loveMatches.createdAt, since)));
  if (incoming.length === 0) return { requests: [] };
  const answered = await db.select({ candidateId: schema.loveMatches.candidateId }).from(schema.loveMatches).where(eq(schema.loveMatches.userId, userId));
  const answeredIds = new Set(answered.map((r) => r.candidateId));
  const blocked = new Set(await blockedIds(userId));
  const open = incoming.filter((r) => !answeredIds.has(r.fromId) && !blocked.has(r.fromId));
  if (open.length === 0) return { requests: [] };
  if (!(await import('../consent/consent.service').then((m) => m.getConsentSettings(userId))).loveEnabled) return { requests: [] };
  const likeMap = await canLikeForLoveBatch(userId, open.map((r) => r.fromId));
  const pending = open.filter((r) => likeMap.get(r.fromId));
  if (pending.length === 0) return { requests: [] };
  const rows = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    avatarSeed: schema.users.avatarSeed, glow: schema.users.glow, bio: schema.users.bio,
    country: schema.users.country, location: schema.users.location, birthdate: schema.users.birthdate,
  }).from(schema.users).where(and(inArray(schema.users.id, pending.map((r) => r.fromId)), isNull(schema.users.bannedAt)));
  const access = await viewableFieldsFor(userId, rows.map((u) => u.id));
  const byId = new Map(rows.map((u) => [u.id, maskForViewer(u, access.get(u.id) ?? { profile: false, photos: false, country: false })]));
  const requests = pending.flatMap((r): LoveRequestDto[] => {
    const u = byId.get(r.fromId);
    if (!u || (computeAge(u.birthdate) ?? 0) < 18) return [];
    return [{ userId: u.id, name: u.name, username: u.username, avatar: u.avatar, avatarSeed: u.avatarSeed, glow: u.glow, bio: u.bio, country: u.country, location: u.location, age: computeAge(u.birthdate), matchScore: r.matchScore, receivedAt: r.createdAt.toISOString() }];
  }).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return { requests };
}

export async function acceptLoveRequest(userId: string, fromUserId: string): Promise<{ matched: boolean; conversationId?: string }> {
  await assertPendingLoveRequest(userId, fromUserId);
  // Le like initial a déjà été instrumenté à l'envoi : on n'émet pas de second love_like ici.
  const result = await swipe(userId, fromUserId, 'like', 'request');
  loveRequestsTotal.inc({ outcome: 'accepted' });
  await recordProductEvent(userId, 'love_request_accepted', {});
  return result;
}

export async function declineLoveRequest(userId: string, fromUserId: string): Promise<{ matched: false }> {
  await assertPendingLoveRequest(userId, fromUserId);
  await swipe(userId, fromUserId, 'pass', 'request');
  loveRequestsTotal.inc({ outcome: 'declined' });
  await recordProductEvent(userId, 'love_request_declined', {});
  return { matched: false };
}

async function assertPendingLoveRequest(userId: string, fromUserId: string): Promise<void> {
  if (userId === fromUserId) throw AppError.badRequest('Requête invalide', 'SELF_REQUEST');
  const since = new Date(Date.now() - LOVE_REQUEST_TTL_DAYS * 86400_000);
  const [row] = await db.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.userId, fromUserId), eq(schema.loveMatches.candidateId, userId), eq(schema.loveMatches.action, 'like'), eq(schema.loveMatches.isMutual, false), gt(schema.loveMatches.createdAt, since))).limit(1);
  if (!row) throw AppError.notFound('Requête Love introuvable ou expirée', 'LOVE_REQUEST_NOT_FOUND');
}
