import { Hono } from 'hono';
import { requireAuth } from '../auth/require-auth';
import { getLocationSettings, updateLocationSettings, getPeopleNearby, getAudience, setAudience, saveAudience, getReach, getNearbyNotify, setNearbyNotify } from './location.service';
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';
import { updateLocationHeartbeat } from './location.heartbeat';
import { getMapStories } from '../stories/stories.map.service';
import { mapStoriesQuerySchema } from '../stories/stories.schemas';
import { geocode } from './geocode.service';
import { createMapNote, deleteMapNote, listMapNotes } from './map-notes.service';
import { checkinPublishSchema, checkinQuerySchema } from './map-checkins.schemas';
import { deleteMyCheckin, publishCheckin } from './map-checkins.service';
import { getMyCheckin, listCheckins } from './map-checkins.list.service';
import { addCloseFriend, listCloseFriends, removeCloseFriend } from './close-friends.service';
import { rateLimitHit } from '../../shared/utils/rate-limit';
import { AppError } from '../../shared/utils/AppError';
import { locationVisibility, locationPrecision, audienceModes } from './location.schema';
import { AUDIENCE_MAX } from './location.audience';

const locationRoutes = new Hono();
locationRoutes.use('*', requireAuth);

const locationSettingsPatchSchema = z.object({
  sharingEnabled: z.boolean().optional(),
  consent: z.boolean().optional(),
  visibility: z.enum(locationVisibility).optional(),
  precision: z.enum(locationPrecision).optional(),
  audienceMode: z.enum(audienceModes).optional(),
  expiresAt: z.string().datetime({ offset: true }).nullable().optional(),
  ghostMode: z.boolean().optional(),
  showDistance: z.boolean().optional(),
  showActiveStatus: z.boolean().optional(),
}).strict();

const heartbeatSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
}).strict();

locationRoutes.get('/location/settings', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, settings: await getLocationSettings(userId) });
});

locationRoutes.patch('/location/settings', zValidator('json', locationSettingsPatchSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, settings: await updateLocationSettings(userId, c.req.valid('json')) });
});

/** Opt-in « quelqu'un est près de toi » (désactivé par défaut). Booléen explicite requis. */
locationRoutes.get('/location/nearby-notify', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, ...(await getNearbyNotify(userId)) });
});

locationRoutes.patch('/location/nearby-notify', zValidator('json', z.object({ enabled: z.boolean() }).strict()), async (c) => {
  const { userId } = c.get('auth');
  return c.json({ success: true, ...(await setNearbyNotify(userId, c.req.valid('json').enabled)) });
});

/** « Partagé avec N » : combien de personnes peuvent voir ma position en ce moment. */
locationRoutes.get('/location/reach', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getReach(userId));
});

/** Liste de personnes choisies pour le partage de position (modes « sélection » / « tous sauf… »). */
locationRoutes.get('/location/audience', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getAudience(userId));
});

/**
 * Une seule route PUT : `{mode, userIds?}` (contrat atomique utilisé par le front) et l'ancien
 * `{memberIds}` (retained pour les consommateurs historiques). Les deux gardent la même validation
 * des suivis mutuels ; le nouveau contrat écrit mode + liste dans une transaction et relit l'état.
 */
const audiencePutSchema = z.union([
  z.object({ mode: z.enum(audienceModes), userIds: z.array(z.string().min(1)).max(AUDIENCE_MAX).optional() }).strict(),
  z.object({ memberIds: z.array(z.string().min(1)).max(AUDIENCE_MAX) }).strict(),
]);
locationRoutes.put('/location/audience', zValidator('json', audiencePutSchema), async (c) => {
  const { userId } = c.get('auth');
  const body = c.req.valid('json');
  if ('mode' in body) return c.json({ success: true, ...(await saveAudience(userId, body.mode, body.userIds)) });
  return c.json(await setAudience(userId, body.memberIds));
});

/** Stories posées sur la carte et visibles par le lecteur (mêmes règles que People Nearby). */
locationRoutes.get('/location/stories', zValidator('query', mapStoriesQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const { lat, lon } = c.req.valid('query');
  const origin = lat !== undefined && lon !== undefined ? { latitude: lat, longitude: lon } : undefined;
  return c.json({ success: true, ...(await getMapStories(userId, origin)) });
});

/** Recherche de lieu (proxy de géocodage, cache + limite de débit). */
locationRoutes.get('/location/geocode', async (c) => {
  const { userId } = c.get('auth');
  return c.json({ results: await geocode(userId, c.req.query('q') ?? '') });
});

/** Notes éphémères (24 h) posées sur la carte, visibles par les amis mutuels. */
const mapNoteSchema = z.object({
  text: z.string().trim().min(1).max(280),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

locationRoutes.get('/location/notes', zValidator('query', mapStoriesQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const { lat, lon } = c.req.valid('query');
  const origin = lat !== undefined && lon !== undefined ? { latitude: lat, longitude: lon } : undefined;
  return c.json(await listMapNotes(userId, origin));
});

locationRoutes.post('/location/notes', zValidator('json', mapNoteSchema), async (c) => {
  const { userId } = c.get('auth');
  const rate = await rateLimitHit(`location:notes:${userId}`, 20, 60 * 60);
  if (!rate.allowed) throw AppError.tooMany('Trop de notes publiées, réessaie plus tard', 'NOTE_RATE_LIMITED');
  return c.json(await createMapNote(userId, c.req.valid('json')), 201);
});

locationRoutes.delete('/location/notes/:id', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await deleteMapNote(userId, c.req.param('id')));
});

/** Présence Maps éphémère : une ligne par personne, 24 h calculées côté serveur. */
locationRoutes.get('/location/checkins', zValidator('query', checkinQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const { lat, lon, radiusKm } = c.req.valid('query');
  return c.json(await listCheckins(userId, { lat, lon, radiusKm }));
});

locationRoutes.get('/location/checkins/me', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await getMyCheckin(userId));
});

locationRoutes.post('/location/checkins', zValidator('json', checkinPublishSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await publishCheckin(userId, c.req.valid('json')), 201);
});

locationRoutes.delete('/location/checkins/me', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await deleteMyCheckin(userId));
});

locationRoutes.get('/location/close-friends', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await listCloseFriends(userId, c.req.query('q')));
});

locationRoutes.put('/location/close-friends/:memberId', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await addCloseFriend(userId, c.req.param('memberId')));
});

locationRoutes.delete('/location/close-friends/:memberId', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await removeCloseFriend(userId, c.req.param('memberId')));
});

locationRoutes.post('/location/heartbeat', zValidator('json', heartbeatSchema), async (c) => {
  const { userId } = c.get('auth');
  const rate = await rateLimitHit(`location:heartbeat:${userId}`, 120, 60);
  if (!rate.allowed) throw AppError.tooMany('Trop de mises à jour de position, réessaie dans un instant', 'RATE_LIMITED');
  const { latitude, longitude } = c.req.valid('json');
  return c.json(await updateLocationHeartbeat(userId, latitude, longitude));
});

/** lat/lon facultatifs mais indissociables : centre d'exploration de la carte, jamais une position enregistrée. */
const optionalCoord = (min: number, max: number) => z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? Number.NaN : v),
  z.coerce.number().finite().min(min).max(max),
);
const nearbyQuerySchema = z.object({
  lat: optionalCoord(-90, 90).optional(),
  lon: optionalCoord(-180, 180).optional(),
}).strict().refine((v) => (v.lat === undefined) === (v.lon === undefined), {
  message: 'lat et lon doivent être fournis ensemble',
  path: ['lat'],
});

locationRoutes.get('/location/nearby', zValidator('query', nearbyQuerySchema), async (c) => {
  const { userId } = c.get('auth');
  const rate = await rateLimitHit(`location:nearby:${userId}`, 60, 60);
  if (!rate.allowed) throw AppError.tooMany('Trop de consultations de la carte, réessaie dans un instant', 'RATE_LIMITED');
  const { lat, lon } = c.req.valid('query');
  // Sans lat/lon : comportement historique exact. Avec : centre d'exploration, aucune écriture en base.
  const exploration = lat !== undefined && lon !== undefined ? { latitude: lat, longitude: lon } : undefined;
  return c.json({ success: true, ...(await getPeopleNearby(userId, exploration)) });
});

export { locationRoutes };
