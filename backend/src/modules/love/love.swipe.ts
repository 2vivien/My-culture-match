/** Like/pass/match mutuel. #347 : transition transactionnelle, effets hors base après le commit. */
import { and, eq, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import type { Notification } from '../../infrastructure/database/schema';
import { redis } from '../../infrastructure/redis';
import { emitToUser } from '../../infrastructure/websocket';
import { matchesCreatedTotal, loveRequestsTotal } from '../../infrastructure/monitoring/metrics';
import { AppError } from '../../shared/utils/AppError';
import { deliverNotification, insertNotificationTx, type NotificationTx } from '../notifications/notifications.service';
import { cacheConversationParticipants, createConversationForUsers } from '../messages/messages.service';
import { compatLove } from '../culture-engine/scoring';
import { canLikeForLove } from '../consent/consent.service';
import { assertLoveAdultUser } from './love.admissibility';
import { PASS_TTL, SWIPED_TTL } from './love.config';
import { consumeLoveDailyQuotaRefundable } from './love.quota.service';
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

export type SwipeTx = NotificationTx;
export type SwipeAction = 'like' | 'pass';

/** Effets différés et remboursements collectés pendant la transaction (#347). */
export type SwipeTxContext = { refunds: Array<() => Promise<void>> };

export type SwipeTxResult = {
  outcome: 'passed' | 'request_sent' | 'matched';
  conversationId?: string;
  notifications: Array<Notification | null>;
};

/**
 * Pré-conditions d'un swipe (âge, blocage, consentement, éligibilité) et score enregistré.
 * Lectures seulement : peut être rejouée sous le verrou de paire par un appelant (#347).
 */
export async function assertSwipeAllowed(userId: string, candidateId: string, action: SwipeAction): Promise<{ score: number }> {
  if (userId === candidateId) throw AppError.badRequest('Impossible de swiper soi-même', 'SELF_SWIPE');
  await assertLoveAdultUser(userId);
  if (await isBlockedBetween(userId, candidateId)) throw AppError.forbidden('Action impossible', 'BLOCKED');
  if (action === 'like' && !(await canLikeForLove(userId, candidateId))) throw AppError.forbidden('Cette personne n’accepte pas les interactions Love dans ses préférences de consentement', 'LOVE_CONSENT_REQUIRED');
  const [candidate] = await db.select().from(schema.users).where(eq(schema.users.id, candidateId)).limit(1);
  if (!candidate) throw AppError.notFound('Candidat introuvable', 'CANDIDATE_NOT_FOUND');
  if (!isAdultForLove(candidate.birthdate) || (computeAge(candidate.birthdate) ?? 0) < 18) throw AppError.badRequest('Profil inéligible', 'CANDIDATE_NOT_ELIGIBLE');
  const [me] = await db.select({ values: schema.users.values, languages: schema.users.languages, country: schema.users.country, region: schema.users.region }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return { score: me ? compatLove(toUserFeatures(me), toUserFeatures(candidate)) : 0 };
}

/**
 * #347 — Transition like/pass/match dans la transaction de l'appelant, sous le verrou de paire.
 * Toutes les écritures (love_matches, conversation, notifications) passent par `tx` : un rollback
 * n'en laisse aucune. Rien n'est diffusé ici ; voir `finalizeSwipe`, après le commit.
 */
export async function applySwipeTx(
  tx: SwipeTx, ctx: SwipeTxContext, userId: string, candidateId: string, action: SwipeAction, score: number,
): Promise<SwipeTxResult> {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${pairLock(userId, candidateId)}))`);
  const mine = await tx.select({ id: schema.loveMatches.id }).from(schema.loveMatches)
    .where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
  if (mine[0]) throw AppError.conflict('Déjà swipé', 'ALREADY_SWIPED');
  if (action === 'pass') {
    await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'pass', matchScore: score, isMutual: false });
    return { outcome: 'passed', notifications: [] };
  }
  const reciprocal = await tx.select().from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, candidateId), eq(schema.loveMatches.candidateId, userId), eq(schema.loveMatches.action, 'like'))).limit(1);
  if (!reciprocal[0]) {
    // Quota pris ici (seule une demande en attente coûte), rendu si la transaction échoue.
    const { refund } = await consumeLoveDailyQuotaRefundable('request', userId);
    ctx.refunds.push(refund);
    await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'like', matchScore: score, isMutual: false });
    const notification = await insertNotificationTx(tx, { userId: candidateId, actorId: userId, type: 'match', action: 'like', target: userId });
    return { outcome: 'request_sent', notifications: [notification] };
  }
  const conversationId = (await createConversationForUsers(userId, candidateId, tx)).id;
  await tx.insert(schema.loveMatches).values({ userId, candidateId, action: 'like', isMutual: true, conversationId });
  await tx.update(schema.loveMatches).set({ isMutual: true, conversationId }).where(and(eq(schema.loveMatches.userId, candidateId), eq(schema.loveMatches.candidateId, userId)));
  const notifications = [
    await insertNotificationTx(tx, { userId, actorId: candidateId, type: 'match', action: 'match', target: candidateId, metadata: { conversationId } }),
    await insertNotificationTx(tx, { userId: candidateId, actorId: userId, type: 'match', action: 'match', target: userId, metadata: { conversationId } }),
  ];
  return { outcome: 'matched', conversationId, notifications };
}

/** Exécute `applySwipeTx` dans sa propre transaction ; quota rendu si elle échoue. */
export async function runSwipeTransaction<T>(work: (tx: SwipeTx, ctx: SwipeTxContext) => Promise<T>): Promise<T> {
  const ctx: SwipeTxContext = { refunds: [] };
  try {
    return await db.transaction((tx) => work(tx, ctx));
  } catch (err) {
    await Promise.allSettled(ctx.refunds.map((r) => r()));
    throw err;
  }
}

/** Effets hors base, après le commit seulement : caches Redis, temps réel, métriques, événements produit. */
export async function finalizeSwipe(
  userId: string, candidateId: string, action: SwipeAction, result: SwipeTxResult, origin: 'swipe' | 'request' | 'snapshot' = 'swipe',
): Promise<void> {
  await redis.sadd(swipedKey(userId), candidateId);
  await redis.expire(swipedKey(userId), SWIPED_TTL);
  await redis.del(`love:candidates:${userId}`);
  if (action === 'pass') {
    await redis.sadd(`love:passed:${userId}`, candidateId);
    await redis.expire(`love:passed:${userId}`, PASS_TTL);
  }
  if (result.conversationId) await cacheConversationParticipants(result.conversationId, userId, candidateId);
  for (const n of result.notifications) await deliverNotification(n);
  if (result.outcome === 'request_sent') {
    emitToUser(candidateId, 'love:like', { userId });
    loveRequestsTotal.inc({ outcome: 'sent' });
  } else if (result.outcome === 'matched') {
    matchesCreatedTotal.inc();
    emitToUser(userId, 'love:match', { userId: candidateId, conversationId: result.conversationId });
    emitToUser(candidateId, 'love:match', { userId, conversationId: result.conversationId });
  }
  if (origin === 'request') return;
  // Un like est un like, même s'il débouche sur un match ; la requête est comptée seulement si elle est restée en attente.
  if (action === 'pass') await recordProductEvent(userId, 'love_pass', {});
  else {
    await recordProductEvent(userId, 'love_like', {});
    if (result.outcome === 'request_sent') await recordProductEvent(userId, 'love_request_sent', {});
  }
}

/** `origin: 'request'` = acceptation/refus d'une requête : swipe déjà compté à l'envoi, on n'émet pas de second like/pass. */
export async function swipe(
  userId: string,
  candidateId: string,
  action: SwipeAction,
  origin: 'swipe' | 'request' = 'swipe',
): Promise<{ matched: boolean; conversationId?: string }> {
  const { score } = await assertSwipeAllowed(userId, candidateId, action);
  const existing = await db.select({ id: schema.loveMatches.id }).from(schema.loveMatches).where(and(eq(schema.loveMatches.userId, userId), eq(schema.loveMatches.candidateId, candidateId))).limit(1);
  if (existing[0]) throw AppError.conflict('Déjà swipé', 'ALREADY_SWIPED');
  const result = await runSwipeTransaction((tx, ctx) => applySwipeTx(tx, ctx, userId, candidateId, action, score));
  await finalizeSwipe(userId, candidateId, action, result, origin);
  return result.outcome === 'matched' ? { matched: true, conversationId: result.conversationId } : { matched: false };
}
