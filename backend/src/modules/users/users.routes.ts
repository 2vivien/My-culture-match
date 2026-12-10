import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { profilePatchSchema, locationUpdateSchema } from './users.schemas';
import { getCurrentUser, getPublicUser, updateProfile, updateLocation, followUser, unfollowUser } from './users.service';
import { getKarma } from './users.karma';
import { listUserPosts } from '../posts/posts.service';
import { canViewField, canViewProfile } from '../consent/consent.service';
import { AppError } from '../../shared/utils/AppError';
import { rateLimitHit } from '../../shared/utils/rate-limit';
import { exportUserData, deleteAccount } from './account.service';
import { DELETE_CONFIRMATION, isDeleteConfirmed } from './account.export';
import { checkOtpSendLimit, verifyOtp } from '../auth/otp.service';
import { enforceFollowRateLimit } from '../follows/follows.rate';
import { db, schema } from '../../infrastructure/database';
import { eq } from 'drizzle-orm';

export const usersModule = new Hono();
usersModule.use('*', requireAuth);

usersModule.get('/me', async (c) => { const { userId } = c.get('auth'); return c.json(await getCurrentUser(userId), 200); });
usersModule.patch('/me', zValidator('json', profilePatchSchema), async (c) => { const { userId } = c.get('auth'); return c.json(await updateProfile(userId, c.req.valid('json')), 200); });
usersModule.patch('/me/location', zValidator('json', locationUpdateSchema), async (c) => { const { userId } = c.get('auth'); return c.json(await updateLocation(userId, c.req.valid('json')), 200); });

/** Export des données personnelles (droit d'accès) — 3 exports par heure. */
usersModule.get('/me/export', async (c) => {
  const { userId } = c.get('auth');
  const rate = await rateLimitHit(`export:${userId}`, 3, 3600);
  if (!rate.allowed) throw AppError.tooMany('Trop d’exports, réessaie plus tard', 'RATE_LIMITED');
  c.header('Content-Disposition', 'attachment; filename="my-culture-match-export.json"');
  return c.json(await exportUserData(userId), 200);
});

/** Envoie un code OTP à l'email du compte pour autoriser la suppression (ré-authentification). */
usersModule.post('/me/delete-otp', async (c) => {
  const { userId } = c.get('auth');
  // Email de connexion du compte (users.email) : user_settings.email n'est renseigné que pour certains comptes.
  const [settings] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!settings?.email) throw AppError.badRequest('Aucun email associé au compte', 'NO_EMAIL');
  const { createOtp } = await import('../auth/otp.service');
  const { sendOtpEmail } = await import('../email/otp.templates');
  const ip = (c.req.header('x-forwarded-for') ?? '').split(',')[0]?.trim() || c.req.header('x-real-ip') || 'unknown';
  const limit = await checkOtpSendLimit(settings.email, ip);
  if (!limit.allowed) throw AppError.tooMany('Trop de codes envoyés, réessaie plus tard', 'OTP_RATE_LIMITED');
  const rate = await rateLimitHit(`delete-otp:${userId}`, 3, 3600);
  if (!rate.allowed) throw AppError.tooMany('Trop de demandes de suppression, réessaie plus tard', 'RATE_LIMITED');
  const { code } = await createOtp(settings.email);
  await sendOtpEmail(settings.email, code, 'fr');
  return c.json({ success: true }, 200);
});

/** Suppression définitive du compte : exige la phrase de confirmation + un code OTP valide (ré-authentification). */
usersModule.delete('/me', async (c) => {
  const { userId } = c.get('auth');
  const body = await c.req.json().catch(() => ({})) as { confirm?: unknown; otp?: unknown };
  if (!isDeleteConfirmed(body.confirm)) {
    throw AppError.badRequest(`Pour confirmer, envoie confirm: « ${DELETE_CONFIRMATION} »`, 'DELETE_CONFIRMATION_REQUIRED');
  }
  const otp = typeof body.otp === 'string' ? body.otp.trim() : '';
  if (!otp) throw AppError.badRequest('Code OTP requis (POST /api/users/me/delete-otp)', 'OTP_REQUIRED');
  // Email de connexion du compte (users.email) : user_settings.email n'est renseigné que pour certains comptes.
  const [settings] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!settings?.email) throw AppError.badRequest('Aucun email associé au compte', 'NO_EMAIL');
  const verification = await verifyOtp(settings.email, otp);
  if (!verification.ok) throw AppError.unauthorized('Code OTP invalide ou expiré', 'INVALID_OTP');
  const rate = await rateLimitHit(`delete-account:${userId}`, 3, 3600);
  if (!rate.allowed) throw AppError.tooMany('Trop de tentatives, réessaie plus tard', 'RATE_LIMITED');
  return c.json(await deleteAccount(userId), 200);
});

usersModule.get('/me/karma', async (c) => { const { userId } = c.get('auth'); return c.json(await getKarma(userId), 200); });

// Karma public d'un profil : même contrôle d'accès que le profil lui-même.
usersModule.get('/:id/karma', async (c) => {
  const targetId = c.req.param('id');
  const viewerId = c.get('auth').userId;
  if (!(await canViewProfile(viewerId, targetId))) throw AppError.forbidden('Ce profil n’est pas accessible avec ses préférences de confidentialité', 'PROFILE_DISCOVERY_FORBIDDEN');
  return c.json(await getKarma(targetId), 200);
});

/** Publications d'un auteur — sert l'onglet « Posts » du profil (même visibilité que le feed). */
usersModule.get('/:id/posts', async (c) => {
  const targetId = c.req.param('id');
  const viewerId = c.get('auth').userId;
  if (!(await canViewProfile(viewerId, targetId))) {
    throw AppError.forbidden('Ce profil n’est pas accessible avec ses préférences de confidentialité', 'PROFILE_DISCOVERY_RESTRICTED');
  }
  const cursor = c.req.query('cursor');
  const limit = Math.min(Math.max(parseInt(c.req.query('limit') ?? '20', 10) || 20, 1), 50);
  return c.json(await listUserPosts(targetId, viewerId, limit, cursor), 200);
});

usersModule.get('/:id', async (c) => {
  const targetId = c.req.param('id');
  const viewerId = c.get('auth').userId;
  if (!(await canViewProfile(viewerId, targetId))) throw AppError.forbidden('Ce profil n’est pas accessible avec ses préférences de confidentialité', 'PROFILE_DISCOVERY_RESTRICTED');
  const profile = await getPublicUser(targetId, viewerId);
  if (viewerId === targetId) return c.json(profile, 200);
  const safe = { ...(profile as unknown as Record<string, unknown>) };
  if (!(await canViewField(viewerId, targetId, 'country'))) {
    // `roots`, `ethnicity` et `village` sont des alias des origines : les
    // supprimer aussi, sinon le réglage pays/restes contourné par la réponse.
    delete safe.country;
    delete safe.region;
    delete safe.village;
    delete safe.ethnicity;
    delete safe.roots;
  }
  if (!(await canViewField(viewerId, targetId, 'relationshipStatus'))) {
    delete safe.situation;
    delete safe.situationDetails;
  }
  if (!(await canViewField(viewerId, targetId, 'photos'))) {
    delete safe.photos;
    delete safe.media;
    delete safe.mediaUrls;
    delete safe.gallery;
    delete safe.avatar;
    delete safe.banner;
  }
  return c.json(safe, 200);
});

usersModule.post('/:id/follow', async (c) => { const { userId } = c.get('auth'); await enforceFollowRateLimit(userId); return c.json(await followUser(userId, c.req.param('id')), 200); });
usersModule.delete('/:id/follow', async (c) => { const { userId } = c.get('auth'); await enforceFollowRateLimit(userId); return c.json(await unfollowUser(userId, c.req.param('id')), 200); });
