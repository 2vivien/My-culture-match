/** Like/pass/match mutuel : extraction move-only + C22 (pass sous le même advisory lock). */
import { and, eq, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { emitToUser } from '../../infrastructure/websocket';
import { matchesCreatedTotal, loveRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { createNotification } from '../notifications/notifications.service';
import { createConversationForUsers } from '../messages/messages.service';
import { compatLove } from '../culture-engine/scoring';
import { canLikeForLove } from '../consent/consent.service';
import { assertLoveAdultUser } from './love.admissibility';
import { PASS_TTL, SWIPED_TTL } from './love.config';
import { consumeLoveQuota } from './love.quota.service';
import { computeAge, isAdultForLove } from './love.rules';
import { toUserFeatures } from './legacy/love-legacy.shared';
import { recordProductEvent } from '../analytics/product-events.service';

export const swipedKey = (userId: string) => `love:swiped:${userId}`;
export const pairLock = (a: string, b: string) => `love:pair:${[a, b].sort().join(':')}`;

export async function isBlockedBetween(a: string, b: string): Promise<boolean> {
  const rows = await db.select({ blockerId: schema.blocks.blockerId }).from(schema.blocks)
    .where(or(and(eq(schema.blocks.blockerId, a), eq(schema.blocks.blockedId, b)),
      and(eq(schema.blocks.blockerId, b), eq(schema.blocks.blockedId, a)))).limit(1);
  return rows.length > 0;
}

/** `origin: 'request'` = acceptation/refus d'une requête : swipe déjà compté à l'envoi, on n'émet pas de second like/pass. */
export async function swipe(
  userId: string,
  candidateId: string,
  action: 'like' | 'pass',
  origin: 'swipe' | 'request' = 'swipe',
): Promise<{ matched: boolean; conversationId?: string }> {
  if (userId === candidateId) throw AppError.badRequest('Impossible de swiper soi-même', 'SELF_SWIPE');
  await assertLoveAdultUser(userId);
  if (await isBlockedBetween(userId, candidateId)) throw AppError.forbidden('Action impossible', 'BLOCKED');
  if (action === 'like' && !(await canLikeForLove(userId, candidateId))) throw AppError.forbidden('Cette personne n’accepte pas les interactions Love dans ses préférences de consentement', 'LOVE_CONSENT_REQUIRED');
  const [candidate] = await db.select().from(schema.users).where(eq(schema.users.id, candidateId)).limit(1);
  if (!candidate) throw AppError.notFound('Candidat introuvable', 'CANDIDATE_NOT_FOUND');
  if (!isAdultForLove(candidate.birthdate) || (computeAge(candidate.birthdate) ?? 0) < 18) throw AppError.badRequest('Profil inéligible', 'CANDIDATE_NOT_ELIGIBLE');
  const [me] = await db.select({ values: schema.users.values, languages: schema.users.languages, country: schema.users.country, region: schema.users.region }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  const score = me ? compatLove(toUserFeatures(me), toUserFeatures(candidate)) : 0;
  const existing = await db.select().from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
  if (existing[0]) throw AppError.conflict('Déjà swipé', 'ALREADY_SWIPED');
  await redis.sadd(swipedKey(userId), candidateId);
  await redis.expire(swipedKey(userId), SWIPED_TTL);
  await redis.del(`love:candidates:${userId}`);
  if (action === 'pass') {
    await redis.sadd(`love:passed:${userId}`, candidateId);
    await redis.expire(`love:passed:${userId}`, PASS_TTL);
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pairLock(userId, candidateId)}))`);
      const already = await tx.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
        .where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
      if (already[0]) throw AppError.conflict('Déjà swipé', 'ALREADY_SWIPED');
      await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'pass', matchScore: score, isMutual: false });
    });
    if (origin === 'swipe') await recordProductEvent(userId, 'love_pass', {});
    return { matched: false };
  }
  let requestSent = false;
  let matchedConversationId: string | undefined;
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pairLock(userId, candidateId)}))`);
    const mine = await tx.select({ id: schema.loveMatches.id }).from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
    if (mine[0]) throw AppError.conflict('Déjà swipé', 'ALREADY_SWIPED');
    const reciprocal = await tx.select().from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, candidateId), eq(schema.loveMatches.candidateId, userId), eq(schema.loveMatches.action, 'like'))).limit(1);
    if (!reciprocal[0]) {
      await consumeLoveQuota('request', userId);
      await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'like', matchScore: score, isMutual: false });
      await createNotification({ userId: candidateId, actorId: userId, type: 'match', action: 'like', target: userId });
      emitToUser(candidateId, 'love:like', { userId });
      loveRequestsTotal.inc({ outcome: 'sent' });
      requestSent = true;
      return;
    }
    const conversationId = (await createConversationForUsers(userId, candidateId)).id;
    await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'like', isMutual: true, conversationId });
    await tx.update(schema.loveMatches).set({ isMutual: true, conversationId }).where(and(eq(schema.loveMatches.userId, candidateId), eq(schema.loveMatches.candidateId, userId)));
    matchesCreatedTotal.inc();
    await createNotification({ userId, actorId: candidateId, type: 'match', action: 'match', target: candidateId, metadata: { conversationId } });
    await createNotification({ userId: candidateId, actorId: userId, type: 'match', action: 'match', target: userId, metadata: { conversationId } });
    emitToUser(userId, 'love:match', { userId: candidateId, conversationId });
    emitToUser(candidateId, 'love:match', { userId, conversationId });
    matchedConversationId = conversationId;
  });
  if (origin === 'swipe') {
    // Un like est un like, même s'il débouche sur un match ; la requête est comptée seulement si elle est restée en attente.
    await recordProductEvent(userId, 'love_like', {});
    if (requestSent) await recordProductEvent(userId, 'love_request_sent', {});
  }
  if (requestSent) return { matched: false };
  return { matched: true, conversationId: matchedConversationId };
}
