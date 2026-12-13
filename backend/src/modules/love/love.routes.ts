import { Hono } from 'hono';
import { env } from '../../config/env';
import { logger } from '../../middleware/logger';
import { AppError } from '../../shared/utils/AppError';
import { loveLegacySwipeCallsTotal } from '../../infrastructure/monitoring/metrics';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { swipeSchema, loveSearchSchema } from './love.schemas';
import { withIdempotency, idempotencyKeyFrom } from '../../shared/utils/idempotency';
import { getLoveCandidates, getLoveCandidate, getActiveLoveMatches, swipe, getLoveSearchQuota, getIncomingLoveRequests, getOutgoingLoveRequests, acceptLoveRequest, declineLoveRequest, cancelOutgoingLoveRequest } from './love.service';
import { loveConversationSchema } from './love.conversation';
import { runLoveConversationTurn } from './love.agent-turn';
import { loveSearchConfirmSchema } from './love.conversation.shared';
import { runConfirmedLoveSearch, runTextLoveSearch } from './love.search-confirm';
import { getOwnedSnapshotWithItems, snapshotNotFound } from './love.snapshots';
import { loveActionSchema, runLoveSnapshotAction } from './love.actions';
import { loveImpressionsSchema, recordLoveImpressions } from './love.impressions';
import { loveProfileSchema } from './love.profile';
import { getLoveProfile, saveLoveProfile } from './love.profile.service';

const loveRoutes = new Hono();
loveRoutes.use('*', requireAuth);

loveRoutes.get('/love/matches', async (c) => { const { userId } = c.get('auth'); const { candidates } = await getLoveCandidates(userId); return c.json(candidates, 200); });
loveRoutes.get('/love/active', async (c) => { const { userId } = c.get('auth'); const { candidates } = await getActiveLoveMatches(userId); return c.json(candidates, 200); });
loveRoutes.get('/love/matches/:id', async (c) => { const { userId } = c.get('auth'); const { candidate } = await getLoveCandidate(userId, c.req.param('id')); return c.json(candidate, 200); });

loveRoutes.post('/love/search', zValidator('json', loveSearchSchema), async (c) => {
  const { userId } = c.get('auth');
  const { query } = c.req.valid('json');
  // La liste renvoyée est enregistrée en snapshot (source text_search) : ses cartes agissent par la sélection.
  return c.json(await runTextLoveSearch(userId, query), 200);
});

loveRoutes.post('/love/conversation', zValidator('json', loveConversationSchema), async (c) => {
  const { userId } = c.get('auth');
  // #346 : un message par tour, historique relu en base ; la proposition devient un snapshot `proposed`.
  return c.json(await runLoveConversationTurn(userId, c.req.valid('json')), 200);
});

/**
 * #345 — Seule entrée du moteur depuis la conversation : action explicite de l'utilisateur
 * (bouton « Lancer la recherche »), avec le jeton émis au tour de proposition.
 */
loveRoutes.post('/love/searches', zValidator('json', loveSearchConfirmSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await runConfirmedLoveSearch(userId, c.req.valid('json')), 200);
});

/** Relecture exacte d'une sélection : ordre, scores et raisons du moteur, tels qu'enregistrés. */
loveRoutes.get('/love/snapshots/:id', async (c) => {
  const { userId } = c.get('auth');
  const found = await getOwnedSnapshotWithItems(userId, c.req.param('id'));
  if (!found) throw snapshotNotFound();
  const { snapshot, items } = found;
  return c.json({
    id: snapshot.id, status: snapshot.status, criteria: snapshot.criteria, algorithmVersion: snapshot.algorithmVersion,
    policyVersion: snapshot.policyVersion, resultCount: snapshot.resultCount, createdAt: snapshot.createdAt, executedAt: snapshot.executedAt,
    expiresAt: snapshot.expiresAt,
    items: items.map((i) => ({ rank: i.rank, candidateId: i.candidateId, scoreDisplay: i.scoreDisplay, reasons: i.reasons, breakdown: i.breakdown })),
  }, 200);
});

/**
 * #347 — Seule voie d'action sur une personne proposée : accept, pass ou defer, rattaché au
 * snapshot qui l'a montrée. Idempotent par `idempotencyKey` (même réponse à chaque rejeu).
 */
loveRoutes.post('/love/snapshots/:id/actions', zValidator('json', loveActionSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await runLoveSnapshotAction(userId, c.req.param('id'), c.req.valid('json')), 200);
});

/**
 * #350-b — Rendu, vue (50 % pendant 1 s) et ouverture de fiche, envoyés par lot. Le rang vient
 * du snapshot ; un candidat hors sélection ou un rang falsifié est rejeté et compté.
 */
loveRoutes.post('/love/snapshots/:id/impressions', zValidator('json', loveImpressionsSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await recordLoveImpressions(userId, c.req.param('id'), c.req.valid('json')), 200);
});

loveRoutes.get('/love/search/quota', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getLoveSearchQuota(userId), 200);
});

loveRoutes.post('/love/swipe', zValidator('json', swipeSchema), async (c) => {
  const { userId: candidateId, action } = c.req.valid('json');
  const { userId } = c.get('auth');
  // #347 : route en retrait ; toute action passe par POST /love/snapshots/:id/actions.
  const mode = env.LOVE_SWIPE_REQUIRES_SNAPSHOT;
  loveLegacySwipeCallsTotal.inc({ mode, action });
  logger.warn({ userId, action, mode, userAgent: c.req.header('user-agent') ?? null }, 'appel à /love/swipe sans sélection');
  if (mode === 'enforce') throw new AppError(410, 'USE_SNAPSHOT_ACTIONS', 'Cette action passe désormais par la sélection : POST /love/snapshots/:id/actions');
  const result = await withIdempotency(`love:swipe:${userId}:${candidateId}`, idempotencyKeyFrom(c), () => swipe(userId, candidateId, action));
  return c.json(result, 200);
});

/** Questionnaire de première utilisation de Love (6 questions, modifiables). */
loveRoutes.get('/love/profile', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getLoveProfile(userId), 200);
});

loveRoutes.put('/love/profile', zValidator('json', loveProfileSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await saveLoveProfile(userId, c.req.valid('json')), 200);
});

/** Requêtes Love reçues (type Tinder) : l'autre personne doit accepter avant toute conversation. */
loveRoutes.get('/love/requests', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getIncomingLoveRequests(userId), 200);
});

/** Requêtes envoyées encore en attente (annulables par l'expéditeur, #335). */
loveRoutes.get('/love/requests/outgoing', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getOutgoingLoveRequests(userId), 200);
});

loveRoutes.post('/love/requests/:userId/accept', async (c) => {
  const { userId } = c.get('auth');
  const fromId = c.req.param('userId');
  return c.json(await withIdempotency(`love:accept:${userId}:${fromId}`, idempotencyKeyFrom(c), () => acceptLoveRequest(userId, fromId)), 200);
});

loveRoutes.post('/love/requests/:userId/decline', async (c) => {
  const { userId } = c.get('auth');
  const fromId = c.req.param('userId');
  return c.json(await withIdempotency(`love:decline:${userId}:${fromId}`, idempotencyKeyFrom(c), () => declineLoveRequest(userId, fromId)), 200);
});

/** Ici :id = DESTINATAIRE de la requête (contrairement à accept/decline où :id = expéditeur). */
loveRoutes.post('/love/requests/outgoing/:userId/cancel', async (c) => {
  const { userId } = c.get('auth');
  const recipientId = c.req.param('userId');
  return c.json(await withIdempotency(`love:cancel:${userId}:${recipientId}`, idempotencyKeyFrom(c), () => cancelOutgoingLoveRequest(userId, recipientId)), 200);
});

export { loveRoutes };
