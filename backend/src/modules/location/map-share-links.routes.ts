import { Hono } from 'hono';
import type { Context, Next } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { rateLimitHit } from '../../shared/utils/rate-limit';
import { AppError } from '../../shared/utils/AppError';
import { clientIpFrom } from '../../shared/utils/client-ip';
import { createShareLinkSchema } from './map-share-links.schemas';
import { createShareLink, readSharedLink, revokeShareLink } from './map-share-links.service';
import { listShareLinks } from './map-share-links.list.service';

const CREATE_PER_HOUR = 10;
const READ_PER_MINUTE = 60;

/** Routes authentifiées : montées avec les modules /api protégés par requireAuth global. */
export const mapShareLinksRoutes = new Hono();
mapShareLinksRoutes.use('*', requireAuth);

mapShareLinksRoutes.post('/map/share-links', zValidator('json', createShareLinkSchema), async (c) => {
  const { userId } = c.get('auth');
  const rate = await rateLimitHit(`map-share:create:${userId}`, CREATE_PER_HOUR, 3600);
  if (!rate.allowed) throw AppError.tooMany('Trop de liens créés, réessaie plus tard', 'SHARE_LINK_RATE_LIMITED');
  // Aucun log du corps : le token brut ne doit jamais sortir du process.
  return c.json(await createShareLink(userId, c.req.valid('json')), 201);
});

mapShareLinksRoutes.get('/map/share-links', async (c) =>
  c.json(await listShareLinks(c.get('auth').userId)));

mapShareLinksRoutes.delete('/map/share-links/:id', async (c) => {
  const ok = await revokeShareLink(c.get('auth').userId, c.req.param('id'));
  if (!ok) throw AppError.notFound('Lien introuvable', 'NOT_FOUND');
  return c.json({ revoked: true });
});

/** Route publique dédiée, SANS requireAuth, montée avant les modules protégés (cf. geoRoutes). */
export const publicMapShareRoutes = new Hono();

/** Préparés avant next() : présents sur succès, 404 uniforme et 429 de rate limit. */
publicMapShareRoutes.use('*', async (c: Context, next: Next) => {
  c.header('Cache-Control', 'no-store');
  c.header('Referrer-Policy', 'no-referrer');
  c.header('X-Robots-Tag', 'noindex, nofollow');
  await next();
});

/** Un seul corps pour inconnu / expiré / révoqué : aucun élément distinctif, pas même un code. */
const unavailable = (c: Context) =>
  c.json({ error: { code: 'NOT_FOUND', message: 'Lien indisponible' } }, 404);

publicMapShareRoutes.get('/map/share/:token', async (c) => {
  const ip = clientIpFrom(
    {
      forwardedFor: c.req.header('x-forwarded-for'),
      realIp: c.req.header('x-real-ip'),
      cfConnectingIp: c.req.header('cf-connecting-ip'),
    },
    (c.env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress,
  );
  const rate = await rateLimitHit(`map-share:read:${ip}`, READ_PER_MINUTE, 60);
  if (!rate.allowed) throw AppError.tooMany('Trop de consultations, réessaie dans un instant', 'SHARE_LINK_RATE_LIMITED');
  const link = await readSharedLink(c.req.param('token'));
  // Le token n'est ni journalisé ni renvoyé : seul le DTO minimal est exposé.
  return link ? c.json(link) : unavailable(c);
});
