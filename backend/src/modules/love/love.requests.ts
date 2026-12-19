/** Requêtes Love reçues / accepter / refuser — extraction move-only depuis love.service. */
import { and, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { emitToUser } from '../../infrastructure/websocket';
import { loveRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { canLikeForLoveBatch, viewableFieldsFor } from '../consent/consent.service';
import { blockedIds } from './legacy/love-legacy.shared';
import { assertLoveAdultUser } from './love.admissibility';
import { LOVE_REQUEST_TTL_DAYS } from './love.config';
import { recordPairFeedbackSafely } from './love.feedback';
import { computeAge, maskForViewer } from './love.rules';
import { isBlockedBetween, pairLock, swipe, swipedKey } from './love.swipe';
import { recordProductEvent } from '../analytics/product-events.service';
import { toLoveFeatures } from './love.features';
import { haversineKm } from './love.math';
import { loadViewer, sharedOriginOf } from './love.ranking';
import { scorePair } from './love.reciprocity';
import type { LoveBreakdown, LoveSharedOrigin } from './love.types';

export interface LoveRequestDto {
  userId: string; name: string; username: string; avatar: string | null; avatarSeed: string | null;
  glow: string | null; bio: string | null; country: string | null; location: string | null;
  age: number | null; matchScore: number; receivedAt: string; sentAt?: string;
  /** Points réellement en commun avec la personne connectée (pour le popup info). */
  sharedValues: string[]; sharedLanguages: string[]; sharedOrigin?: LoveSharedOrigin;
  /** Distance GPS en km si les deux positions sont partagées ; pourcentages des 5 dimensions du moteur. */
  distanceKm?: number; breakdown?: LoveBreakdown;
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
    country: schema.users.country, internalCountry: schema.users.country, location: schema.users.location, birthdate: schema.users.birthdate,
    gender: schema.users.gender, latitude: schema.users.latitude, longitude: schema.users.longitude,
    locationSharingEnabled: schema.users.locationSharingEnabled, values: schema.users.values, criteria: schema.users.criteria,
    languages: schema.users.languages, ethnicity: schema.users.ethnicity, region: schema.users.region, village: schema.users.village,
    residenceCountry: schema.users.residenceCountry, residenceRegion: schema.users.residenceRegion,
    residenceCity: schema.users.residenceCity, residenceSource: schema.users.residenceSource, situation: schema.users.situation,
  }).from(schema.users).where(and(inArray(schema.users.id, pending.map((r) => r.fromId)), isNull(schema.users.bannedAt)));
  const access = await viewableFieldsFor(userId, rows.map((u) => u.id));
  const viewer = await loadViewer(userId);
  const rawById = new Map(rows.map((u) => [u.id, u]));
  const byId = new Map(rows.map((u) => [u.id, maskForViewer(u, access.get(u.id) ?? { profile: false, photos: false, country: false })]));
  const requests = pending.flatMap((r): LoveRequestDto[] => {
    const u = byId.get(r.fromId);
    if (!u || (computeAge(u.birthdate) ?? 0) < 18) return [];
    const raw = rawById.get(r.fromId)!;
    const cand = toLoveFeatures(raw, null);
    const dist = viewer.features.position && cand.position ? haversineKm(viewer.features.position.latitude, viewer.features.position.longitude, cand.position.latitude, cand.position.longitude) : null;
    return [{ userId: u.id, name: u.name, username: u.username, avatar: u.avatar, avatarSeed: u.avatarSeed, glow: u.glow, bio: u.bio, country: u.country, location: u.location, age: computeAge(u.birthdate), matchScore: r.matchScore, receivedAt: r.createdAt.toISOString(), sharedValues: cand.values.filter((v) => viewer.features.values.includes(v)), sharedLanguages: cand.languages.filter((l) => viewer.features.languages.some((v) => v.toLowerCase() === l.toLowerCase())), sharedOrigin: sharedOriginOf(viewer.features, cand, { ...raw, country: u.country, region: u.region }), ...(dist != null ? { distanceKm: Math.round(dist * 10) / 10 } : {}), breakdown: scorePair(viewer.features, cand).breakdown }];
  }).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  return { requests };
}

/** Requêtes Love ENVOYÉES encore en attente : celles que l'expéditeur peut annuler (#335). */
export async function getOutgoingLoveRequests(userId: string): Promise<{ requests: LoveRequestDto[] }> {
  const since = new Date(Date.now() - LOVE_REQUEST_TTL_DAYS * 86400_000);
  const sent = await db.select({ toId: schema.loveMatches.candidateId, matchScore: schema.loveMatches.matchScore, createdAt: schema.loveMatches.createdAt })
    .from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.action, 'like'), eq(schema.loveMatches.isMutual, false), gt(schema.loveMatches.createdAt, since)));
  if (sent.length === 0) return { requests: [] };
  const answered = await db.select({ fromId: schema.loveMatches.userId }).from(schema.loveMatches).where(eq(schema.loveMatches.candidateId, userId));
  const answeredIds = new Set(answered.map((r) => r.fromId));
  const blocked = new Set(await blockedIds(userId));
  const open = sent.filter((r) => !answeredIds.has(r.toId) && !blocked.has(r.toId));
  if (open.length === 0) return { requests: [] };
  const rows = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    avatarSeed: schema.users.avatarSeed, glow: schema.users.glow, bio: schema.users.bio,
    country: schema.users.country, location: schema.users.location, birthdate: schema.users.birthdate,
  }).from(schema.users).where(and(inArray(schema.users.id, open.map((r) => r.toId)), isNull(schema.users.bannedAt)));
  const access = await viewableFieldsFor(userId, rows.map((u) => u.id));
  const byId = new Map(rows.map((u) => [u.id, maskForViewer(u, access.get(u.id) ?? { profile: false, photos: false, country: false })]));
  const requests = open.flatMap((r): LoveRequestDto[] => {
    const u = byId.get(r.toId);
    if (!u || (computeAge(u.birthdate) ?? 0) < 18) return [];
    const at = r.createdAt.toISOString();
    return [{ userId: u.id, name: u.name, username: u.username, avatar: u.avatar, avatarSeed: u.avatarSeed, glow: u.glow, bio: u.bio, country: u.country, location: u.location, age: computeAge(u.birthdate), matchScore: r.matchScore, receivedAt: at, sentAt: at, sharedValues: [], sharedLanguages: [] }];
  }).sort((a, b) => b.sentAt!.localeCompare(a.sentAt!));
  return { requests };
}

export async function acceptLoveRequest(userId: string, fromUserId: string): Promise<{ matched: boolean; conversationId?: string }> {
  await assertPendingLoveRequest(userId, fromUserId);
  // Le like initial a déjà été instrumenté à l'envoi : on n'émet pas de second love_like ici.
  const result = await swipe(userId, fromUserId, 'like', 'request');
  // #350-a : le match est rattaché au dernier snapshot de chacun qui montrait l'autre.
  if (result.matched) await Promise.all([recordPairFeedbackSafely(fromUserId, userId, 'matched'), recordPairFeedbackSafely(userId, fromUserId, 'matched')]);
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

/**
 * Annulation par l'expéditeur de sa propre requête en attente (#335).
 * Le paramètre est le DESTINATAIRE ; l'expéditeur est l'utilisateur authentifié.
 * Même advisory lock pair que swipe/accept/decline : aucune course ne peut
 * produire un état incohérent (acceptation simultanée, match créé à tort…).
 */
export async function cancelOutgoingLoveRequest(senderId: string, recipientId: string): Promise<{ cancelled: true }> {
  if (senderId === recipientId) throw AppError.badRequest('Requête invalide', 'SELF_REQUEST');
  await assertLoveAdultUser(senderId);
  if (await isBlockedBetween(senderId, recipientId)) throw AppError.forbidden('Action impossible', 'BLOCKED');
  const since = new Date(Date.now() - LOVE_REQUEST_TTL_DAYS * 86400_000);
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pairLock(senderId, recipientId)}))`);
    const [row] = await tx.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
      .where(and(eq(schema.loveMatches.userId, senderId), eq(schema.loveMatches.candidateId, recipientId), eq(schema.loveMatches.action, 'like'), eq(schema.loveMatches.isMutual, false), gt(schema.loveMatches.createdAt, since))).limit(1);
    if (!row) throw AppError.notFound('Requête Love introuvable ou expirée', 'LOVE_REQUEST_NOT_FOUND');
    const [reciprocal] = await tx.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
      .where(and(eq(schema.loveMatches.userId, recipientId), eq(schema.loveMatches.candidateId, senderId))).limit(1);
    if (reciprocal) throw AppError.notFound('Requête Love introuvable ou expirée', 'LOVE_REQUEST_NOT_FOUND');
    await tx.delete(schema.loveMatches).where(eq(schema.loveMatches.id, row.id));
    await tx.delete(schema.notifications).where(and(
      eq(schema.notifications.userId, recipientId), eq(schema.notifications.actorId, senderId),
      eq(schema.notifications.type, 'match'), eq(schema.notifications.action, 'like'), eq(schema.notifications.target, senderId)));
  });
  await redis.srem(swipedKey(senderId), recipientId);
  await redis.del(`love:candidates:${senderId}`, `love:candidates:${recipientId}`);
  emitToUser(recipientId, 'love:like:cancelled', { userId: senderId });
  loveRequestsTotal.inc({ outcome: 'cancelled' });
  await recordProductEvent(senderId, 'love_request_cancelled', {});
  return { cancelled: true };
}

async function assertPendingLoveRequest(userId: string, fromUserId: string): Promise<void> {
  if (userId === fromUserId) throw AppError.badRequest('Requête invalide', 'SELF_REQUEST');
  const since = new Date(Date.now() - LOVE_REQUEST_TTL_DAYS * 86400_000);
  const [row] = await db.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.userId, fromUserId), eq(schema.loveMatches.candidateId, userId), eq(schema.loveMatches.action, 'like'), eq(schema.loveMatches.isMutual, false), gt(schema.loveMatches.createdAt, since))).limit(1);
  if (!row) throw AppError.notFound('Requête Love introuvable ou expirée', 'LOVE_REQUEST_NOT_FOUND');
}
