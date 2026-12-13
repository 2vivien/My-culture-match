import { and, eq, gte, inArray, lte, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { emitToUser } from '../../infrastructure/websocket';
import { userLocationSettings, locationAudience, audienceModes, locationPrecision, locationVisibility, type AudienceMode, type LocationPrecision, type LocationVisibility } from './location.schema';
import { requiresConsent, computeReach, isPositionFresh, type Reach } from './location.policy';
import { AppError } from '../../shared/utils/AppError';
import { haversineKm } from '../users/users.service';
import { evaluateNearbyCandidate, NEARBY_RADIUS_KM, type NearbyCandidate, type NearbyRelations } from './location.nearby.filter';
import { computeVisibleMatchScore } from '../users/match-score';
import { discoverableFieldsFor } from '../consent/consent.service';
import { jitterSecret, obfuscatePosition } from './location.privacy';
import { env } from '../../config/env';
import { invalidateLocationCaches, enableLocationSharing, disableLocationSharing } from './location.sharing';
import { normalizeAudienceIds } from './location.audience';

const cacheKey = (id: string) => `location:settings:${id}`;
const LOCATION_EVENT = 'location:nearby:update';
/** Exécuteur Drizzle : connexion ou transaction (les écritures atomiques passent par cette dernière). */
type DbExecutor = Pick<typeof db, 'select' | 'insert'>;

export interface LocationSettingsDto {
  sharingEnabled: boolean;
  visibility: LocationVisibility;
  precision: LocationPrecision;
  ghostMode: boolean;
  audienceMode: AudienceMode;
  showDistance: boolean;
  showActiveStatus: boolean;
  /** Opt-in : être prévenu discrètement qu'une personne visible est près de soi. Désactivé par défaut. */
  nearbyNotify: boolean;
  expiresAt: string | null;
}

const validVisibility = (v: unknown): v is LocationVisibility => typeof v === 'string' && (locationVisibility as readonly string[]).includes(v);
const validAudience = (v: unknown): v is AudienceMode => typeof v === 'string' && (audienceModes as readonly string[]).includes(v);
const validPrecision = (v: unknown): v is LocationPrecision => typeof v === 'string' && (locationPrecision as readonly string[]).includes(v);

async function rowFor(userId: string, executor: DbExecutor = db) {
  const [row] = await executor.select().from(userLocationSettings).where(eq(userLocationSettings.userId, userId)).limit(1);
  if (row) return row;
  const [created] = await executor.insert(userLocationSettings).values({ userId }).returning();
  if (!created) throw AppError.badRequest('Réglages de localisation non initialisés', 'LOCATION_SETTINGS_INIT_FAILED');
  return created;
}

export async function getLocationSettings(userId: string): Promise<LocationSettingsDto> {
  const cached = await redis.get(cacheKey(userId));
  if (cached) return JSON.parse(cached) as LocationSettingsDto;
  const [user] = await db.select({ sharingEnabled: schema.users.locationSharingEnabled }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  const row = await rowFor(userId);
  const dto: LocationSettingsDto = {
    sharingEnabled: user.sharingEnabled,
    visibility: validVisibility(row.visibility) ? row.visibility : 'nearby',
    precision: validPrecision(row.precision) ? row.precision : 'approximate',
    ghostMode: row.ghostMode,
    audienceMode: validAudience(row.audienceMode) ? row.audienceMode : 'default',
    showDistance: row.showDistance,
    showActiveStatus: row.showActiveStatus,
    nearbyNotify: row.nearbyNotify === true,
    expiresAt: row.expiresAt?.toISOString() ?? null,
  };
  await redis.set(cacheKey(userId), JSON.stringify(dto), 'EX', 300);
  return dto;
}

export async function updateLocationSettings(userId: string, input: Partial<Omit<LocationSettingsDto, 'nearbyNotify'>> & { consent?: boolean }): Promise<LocationSettingsDto> {
  const current = await rowFor(userId);
  if (input.sharingEnabled !== undefined) {
    const [me] = await db.select({ enabled: schema.users.locationSharingEnabled }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    if (requiresConsent({ currentlyEnabled: Boolean(me?.enabled), wantsEnabled: input.sharingEnabled, consent: input.consent === true })) {
      throw AppError.badRequest('Active le partage de position explicitement (consent: true)', 'LOCATION_CONSENT_REQUIRED');
    }
  }
  const visibility = input.visibility ?? current.visibility;
  const precision = input.precision ?? current.precision;
  const audienceMode = input.audienceMode ?? (validAudience(current.audienceMode) ? current.audienceMode : 'default');
  if (!validAudience(audienceMode)) throw AppError.badRequest('Audience de localisation invalide', 'INVALID_LOCATION_AUDIENCE');
  if (!validVisibility(visibility)) throw AppError.badRequest('Visibilité de localisation invalide', 'INVALID_LOCATION_VISIBILITY');
  if (!validPrecision(precision)) throw AppError.badRequest('Précision de localisation invalide', 'INVALID_LOCATION_PRECISION');
  const expiresAt = input.expiresAt === null ? null : input.expiresAt ? new Date(input.expiresAt) : current.expiresAt;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw AppError.badRequest('Expiration invalide', 'INVALID_LOCATION_EXPIRY');

  await db.transaction(async (tx) => {
    await rowFor(userId, tx);
    await tx.insert(userLocationSettings).values({
      userId, visibility, precision, audienceMode,
      ghostMode: input.ghostMode ?? current.ghostMode,
      showDistance: input.showDistance ?? current.showDistance,
      showActiveStatus: input.showActiveStatus ?? current.showActiveStatus,
      expiresAt, updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: userLocationSettings.userId,
      set: {
        visibility, precision, audienceMode,
        ghostMode: input.ghostMode ?? current.ghostMode,
        showDistance: input.showDistance ?? current.showDistance,
        showActiveStatus: input.showActiveStatus ?? current.showActiveStatus,
        expiresAt, updatedAt: new Date(),
      },
    });
    // Même chemin métier que PATCH /users/me/location, dans CETTE transaction.
    // Sans nouvelles coordonnées, sharingOnPatch ne rafraîchit PAS locationUpdatedAt.
    if (input.sharingEnabled === false) await disableLocationSharing(userId, tx);
    if (input.sharingEnabled === true) await enableLocationSharing(userId, undefined, tx);
  });
  await invalidateLocationCaches(userId);
  const settings = await getLocationSettings(userId);
  await notifyLocationChange(userId, settings);
  return settings;
}

/** Active / désactive la notification « près de toi » (opt-in explicite, désactivée par défaut). */
export async function setNearbyNotify(userId: string, enabled: boolean): Promise<{ nearbyNotify: boolean }> {
  await rowFor(userId);
  await db.update(userLocationSettings).set({ nearbyNotify: enabled, updatedAt: new Date() }).where(eq(userLocationSettings.userId, userId));
  await redis.del(cacheKey(userId));
  return { nearbyNotify: enabled };
}

export async function getNearbyNotify(userId: string): Promise<{ nearbyNotify: boolean }> {
  return { nearbyNotify: (await getLocationSettings(userId)).nearbyNotify === true };
}

/**
 * Distance affichable : palier grossier dérivé de la position PUBLIQUE (obfusquée).
 * 1 km sous 10 km, 5 km au-dessus : aucune requête ne peut en déduire une position
 * plus précise que la cellule déjà publiée.
 */
export function coarseDistanceKm(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  if (distanceKm < 10) return Math.max(1, Math.round(distanceKm));
  return Math.round(distanceKm / 5) * 5;
}

export function boundingBox(latitude: number, longitude: number, radiusKm: number) {
  const latDelta = radiusKm / 111;
  const lonDelta = radiusKm / (111 * Math.max(Math.cos((latitude * Math.PI) / 180), 0.2));
  return { minLat: latitude - latDelta, maxLat: latitude + latDelta, minLon: longitude - lonDelta, maxLon: longitude + lonDelta };
}

/**
 * Ami = abonnement mutuel confirmé : je le suis ET il me suit (les deux ACCEPTED).
 * C'est ce lien — et lui seul — qui ouvre le partage de position.
 */
export async function mutualFollowIds(userId: string): Promise<Set<string>> {
  const [outgoing, incoming] = await Promise.all([
    db.select({ id: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, userId), eq(schema.follows.status, 'ACCEPTED'))),
    db.select({ id: schema.follows.followerId }).from(schema.follows)
      .where(and(eq(schema.follows.followingId, userId), eq(schema.follows.status, 'ACCEPTED'))),
  ]);
  const followed = new Set(outgoing.map((r) => r.id));
  return new Set(incoming.map((r) => r.id).filter((id) => followed.has(id)));
}

/** Amis d'amis : personnes suivies par mes amis (abonnements acceptés). */
export async function friendsOfFriendsIds(friendIds: Set<string>, userId: string): Promise<Set<string>> {
  if (friendIds.size === 0) return new Set();
  const rows = await db.select({ followerId: schema.follows.followerId, followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(and(eq(schema.follows.status, 'ACCEPTED'), inArray(schema.follows.followerId, [...friendIds])));
  const result = new Set<string>();
  for (const row of rows) {
    if (row.followingId !== userId && !friendIds.has(row.followingId)) result.add(row.followingId);
  }
  return result;
}

export async function blockedBetween(userId: string): Promise<Set<string>> {
  const rows = await db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks)
    .where(or(eq(schema.blocks.blockerId, userId), eq(schema.blocks.blockedId, userId)));
  return new Set(rows.map(r => r.blockerId === userId ? r.blockedId : r.blockerId));
}

/**
 * Carte People Nearby. `exploration` (centre de recherche temporaire fourni en query) remplace la
 * position stockée du lecteur pour le boundingBox ET le calcul de distance — sans jamais écrire en base
 * ni activer le partage. Sans exploration, le comportement historique est inchangé : partage activé et
 * coordonnées stockées requis. Les règles de visibilité (evaluateNearbyCandidate) sont identiques.
 */
export async function getPeopleNearby(userId: string, exploration?: { latitude: number; longitude: number }) {
  const [viewer] = await db.select({ latitude: schema.users.latitude, longitude: schema.users.longitude, sharingEnabled: schema.users.locationSharingEnabled, values: schema.users.values, languages: schema.users.languages, country: schema.users.country })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!viewer) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  const stored = viewer.sharingEnabled && viewer.latitude !== null && viewer.longitude !== null
    ? { latitude: viewer.latitude, longitude: viewer.longitude }
    : null;
  const origin = exploration ?? stored;
  if (!origin) return { people: [], total: 0 };

  const [friends, blocked] = await Promise.all([mutualFollowIds(userId), blockedBetween(userId)]);
  const fof = await friendsOfFriendsIds(friends, userId);
  const { minLat, maxLat, minLon, maxLon } = boundingBox(origin.latitude, origin.longitude, NEARBY_RADIUS_KM);
  const candidates = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
    bio: schema.users.bio, country: schema.users.country, location: schema.users.location, languages: schema.users.languages,
    values: schema.users.values, intention: schema.users.intention, latitude: schema.users.latitude, longitude: schema.users.longitude,
    locationUpdatedAt: schema.users.locationUpdatedAt, visibility: userLocationSettings.visibility, precision: userLocationSettings.precision,
    ghost: userLocationSettings.ghostMode, showDistance: userLocationSettings.showDistance, showActive: userLocationSettings.showActiveStatus,
    expiresAt: userLocationSettings.expiresAt, audienceMode: userLocationSettings.audienceMode,
  }).from(schema.users).leftJoin(userLocationSettings, eq(userLocationSettings.userId, schema.users.id)).where(and(
    eq(schema.users.profileCompleted, true), eq(schema.users.locationSharingEnabled, true),
    gte(schema.users.latitude, minLat), lte(schema.users.latitude, maxLat), gte(schema.users.longitude, minLon), lte(schema.users.longitude, maxLon),
  )).limit(1000);

  // Propriétaires dont la liste d'audience contient le demandeur (une seule requête pour tous les candidats).
  const listedRows = candidates.length > 0
    ? await db.select({ ownerId: locationAudience.ownerId }).from(locationAudience).where(and(eq(locationAudience.memberId, userId), inArray(locationAudience.ownerId, candidates.map((c) => c.id))))
    : [];
  const listedBy = new Set(listedRows.map((r) => r.ownerId));

  // Accès par champ batché (découvrabilité + profil/photos/pays) : la projection
  // nearby masque avatar et pays selon les préférences, comme le profil.
  const access = await discoverableFieldsFor(userId, candidates.map((c) => c.id));
  const people: Array<Record<string, unknown>> = [];
  for (const c of candidates) {
    // Filtrage du rayon : distance exacte, côté serveur uniquement (jamais renvoyée).
    const distance = c.latitude !== null && c.longitude !== null ? haversineKm(origin.latitude, origin.longitude, c.latitude, c.longitude) : null;
    const decision = evaluateNearbyCandidate(userId, c, { friendIds: friends, friendOfFriendIds: fof, blockedIds: blocked, listedByIds: listedBy }, distance);
    if (!decision.visible || distance === null || c.latitude === null || c.longitude === null) continue;
    const disc = access.get(c.id);
    if (!disc?.discoverable || !disc.profile) continue;
    const precision = validPrecision(c.precision) ? c.precision : 'approximate';
    // Distance affichable : calculée depuis la position PUBLIQUE (obfusquée), puis regroupée en paliers.
    const position = obfuscatePosition(c.latitude, c.longitude, c.id, precision, jitterSecret(env));
    const publicDistance = haversineKm(origin.latitude, origin.longitude, position.latitude, position.longitude);
    const distanceKm = c.showDistance ? coarseDistanceKm(publicDistance) : null;
    people.push({
      id: c.id, name: c.name, username: c.username, avatar: disc.photos ? c.avatar : null, bio: c.bio, country: disc.country ? c.country : null, location: disc.country ? c.location : null,
      languages: c.languages, values: c.values, intention: c.intention, matchScore: computeVisibleMatchScore(viewer, c, access.get(c.id)?.country ?? false), ...position, distanceKm,
      distanceLabel: distanceKm === null ? null : distanceKm < 1 ? 'Nearby' : `~${distanceKm} km away`,
      isMutualFollow: friends.has(c.id), isFriendOfFriend: fof.has(c.id),
      // Badge « actif » = 120 s, notion DISTINCTE de la fraîcheur d'exposition (POSITION_FRESHNESS_MS = 5 min) :
      // une position peut être diffusée sans que le badge « actif » soit allumé. Ne pas confondre les deux seuils.
      isActive: c.showActive ? !!c.locationUpdatedAt && Date.now() - c.locationUpdatedAt.getTime() < 120000 : false,
    });
  }
  people.sort((a, b) => Number(a.distanceKm ?? 999) - Number(b.distanceKm ?? 999));
  return { people: people.slice(0, 200), total: people.length };
}

const NO_IDS: ReadonlySet<string> = new Set();

/**
 * Émet `location:nearby:update` uniquement vers les voisins qui peuvent réellement voir `emitter`.
 *
 * Mêmes règles que le REST (`evaluateNearbyCandidate`) : blocage dans un sens ou dans l'autre,
 * visibilité (`nobody` compris), audience `selected`/`except`, mode fantôme, expiration et rayon.
 * L'évaluation se fait du point de vue de chaque destinataire : l'émetteur est le « candidat ».
 * Le graphe de suivis mutuels et les blocages étant symétriques, les relations sont calculées une seule
 * fois côté émetteur, puis projetées par destinataire.
 */
export async function emitNearbyUpdateToVisibleNeighbors(
  emitterId: string,
  emitter: NearbyCandidate,
  excludeIds: ReadonlySet<string> = NO_IDS,
): Promise<void> {
  if (emitter.latitude === null || emitter.longitude === null) return;
  const { minLat, maxLat, minLon, maxLon } = boundingBox(emitter.latitude, emitter.longitude, NEARBY_RADIUS_KM);
  const recipients = await db.select({
    id: schema.users.id, latitude: schema.users.latitude, longitude: schema.users.longitude,
  }).from(schema.users).leftJoin(userLocationSettings, eq(userLocationSettings.userId, schema.users.id)).where(and(
    eq(schema.users.profileCompleted, true), eq(schema.users.locationSharingEnabled, true), eq(userLocationSettings.ghostMode, false),
    gte(schema.users.latitude, minLat), lte(schema.users.latitude, maxLat),
    gte(schema.users.longitude, minLon), lte(schema.users.longitude, maxLon),
  )).limit(300);
  if (recipients.length === 0) return;

  const [friends, blocked] = await Promise.all([mutualFollowIds(emitterId), blockedBetween(emitterId)]);
  const fof = await friendsOfFriendsIds(friends, emitterId);
  const listedRows = await db.select({ memberId: locationAudience.memberId }).from(locationAudience).where(eq(locationAudience.ownerId, emitterId));
  const listed = new Set(listedRows.map((r) => r.memberId));

  for (const recipient of recipients) {
    if (recipient.id === emitterId || excludeIds.has(recipient.id)) continue;
    if (recipient.latitude === null || recipient.longitude === null) continue;
    // Distance exacte côté serveur uniquement : elle sert à la décision, jamais à la charge utile.
    const distanceKm = haversineKm(emitter.latitude, emitter.longitude, recipient.latitude, recipient.longitude);
    const relations: NearbyRelations = {
      friendIds: friends.has(recipient.id) ? new Set([emitterId]) : NO_IDS,
      friendOfFriendIds: fof.has(recipient.id) ? new Set([emitterId]) : NO_IDS,
      blockedIds: blocked.has(recipient.id) ? new Set([emitterId]) : NO_IDS,
      listedByIds: listed.has(recipient.id) ? new Set([emitterId]) : NO_IDS,
    };
    if (evaluateNearbyCandidate(recipient.id, emitter, relations, distanceKm).visible) {
      emitToUser(recipient.id, LOCATION_EVENT, { userId: emitterId, action: 'refresh' });
    }
  }
}

async function notifyLocationChange(userId: string, settings: LocationSettingsDto) {
  if (!settings.sharingEnabled || settings.ghostMode) return;
  const [user] = await db.select({ latitude: schema.users.latitude, longitude: schema.users.longitude, locationUpdatedAt: schema.users.locationUpdatedAt }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (user?.latitude === null || user?.latitude === undefined || user.longitude === null || user.longitude === undefined) return;
  // Chemin d'émission sans heartbeat : on relit l'horodatage stocké. S'il est périmé,
  // evaluateNearbyCandidate refusera l'émetteur pour tous les destinataires.
  await emitNearbyUpdateToVisibleNeighbors(userId, {
    id: userId,
    latitude: user.latitude,
    longitude: user.longitude,
    locationUpdatedAt: user.locationUpdatedAt,
    visibility: settings.visibility,
    audienceMode: settings.audienceMode,
    ghost: settings.ghostMode,
    expiresAt: settings.expiresAt ? new Date(settings.expiresAt) : null,
  });
}

/** Liste d'audience : lecture (profils minimaux des personnes suivies choisies). */
export async function getAudience(userId: string): Promise<{ members: Array<{ id: string; name: string; username: string; avatar: string | null }> }> {
  const rows = await db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar })
    .from(locationAudience).innerJoin(schema.users, eq(schema.users.id, locationAudience.memberId))
    .where(eq(locationAudience.ownerId, userId));
  return { members: rows };
}

/** Liste d'audience : remplacement. Seules des personnes suivies mutuellement peuvent y figurer. */
export async function setAudience(userId: string, memberIds: string[]): Promise<{ members: number }> {
  const unique = normalizeAudienceIds('selected', memberIds, userId);
  const friends = await mutualFollowIds(userId);
  const stranger = unique.find((id) => !friends.has(id));
  if (stranger) throw AppError.badRequest('Seules les personnes que tu suis mutuellement peuvent figurer dans ton audience', 'AUDIENCE_NOT_FOLLOWED');
  await db.transaction(async (tx) => {
    await tx.delete(locationAudience).where(eq(locationAudience.ownerId, userId));
    if (unique.length > 0) await tx.insert(locationAudience).values(unique.map((memberId) => ({ ownerId: userId, memberId })));
  });
  await redis.del(cacheKey(userId));
  return { members: unique.length };
}

/**
 * PUT /api/location/audience — contrat atomique : mode et liste écrits dans UNE transaction.
 * Le mode `default` vide la liste dans la même transaction. Le contrat historique `{memberIds}`
 * reste accepté par la route pour les anciens consommateurs ; le front utilise désormais celui-ci.
 */
export async function saveAudience(userId: string, mode: AudienceMode, userIds: string[] = []): Promise<{ settings: LocationSettingsDto; audience: { members: Array<{ id: string; name: string; username: string; avatar: string | null }> } }> {
  const unique = normalizeAudienceIds(mode, userIds, userId);
  const friends = await mutualFollowIds(userId);
  const stranger = unique.find((id) => !friends.has(id));
  if (stranger) throw AppError.badRequest('Seules les personnes que tu suis mutuellement peuvent figurer dans ton audience', 'AUDIENCE_NOT_FOLLOWED');

  await db.transaction(async (tx) => {
    await rowFor(userId, tx);
    await tx.insert(userLocationSettings).values({ userId, audienceMode: mode, updatedAt: new Date() })
      .onConflictDoUpdate({ target: userLocationSettings.userId, set: { audienceMode: mode, updatedAt: new Date() } });
    await tx.delete(locationAudience).where(eq(locationAudience.ownerId, userId));
    if (unique.length > 0) await tx.insert(locationAudience).values(unique.map((memberId) => ({ ownerId: userId, memberId })));
  });
  // Invalidation APRÈS commit : un rollback ne doit pas laisser un cache vide mais cohérent avec l'ancien état.
  await invalidateLocationCaches(userId);
  // État relu depuis la base après commit (jamais depuis une valeur calculée à l'écriture).
  return { settings: await getLocationSettings(userId), audience: await getAudience(userId) };
}

/** GET /location/reach — « Ta position est partagée avec N personnes ». */
export async function getReach(userId: string): Promise<Reach> {
  const settings = await getLocationSettings(userId);
  const [me] = await db.select({ locationUpdatedAt: schema.users.locationUpdatedAt }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  const locationUpdatedAt = me?.locationUpdatedAt ?? null;
  if (!settings.sharingEnabled) return computeReach({ sharingEnabled: false, ghostMode: settings.ghostMode, expiresAt: null, locationUpdatedAt, viewerFreshIds: new Set(), visibility: settings.visibility, mode: settings.audienceMode, friendIds: new Set(), friendOfFriendIds: new Set(), listedIds: new Set() });
  const [friends, blocked] = await Promise.all([mutualFollowIds(userId), blockedBetween(userId)]);
  for (const id of blocked) friends.delete(id);
  const fof = await friendsOfFriendsIds(friends, userId);
  for (const id of blocked) fof.delete(id);
  const listedRows = await db.select({ memberId: locationAudience.memberId }).from(locationAudience).where(eq(locationAudience.ownerId, userId));
  // Une seule requête pour tous les spectateurs connus : un spectateur périmé ne peut pas me localiser.
  const viewerIds = [...new Set([...friends, ...fof])];
  const viewerRows = viewerIds.length > 0
    ? await db.select({ id: schema.users.id, locationUpdatedAt: schema.users.locationUpdatedAt }).from(schema.users).where(inArray(schema.users.id, viewerIds))
    : [];
  const viewerFreshIds = new Set(viewerRows.filter((r) => isPositionFresh(r.locationUpdatedAt, new Date())).map((r) => r.id));
  return computeReach({
    sharingEnabled: true,
    ghostMode: settings.ghostMode,
    expiresAt: settings.expiresAt ? new Date(settings.expiresAt) : null,
    locationUpdatedAt,
    viewerFreshIds,
    visibility: settings.visibility,
    mode: settings.audienceMode,
    friendIds: friends,
    friendOfFriendIds: fof,
    listedIds: new Set(listedRows.map((r) => r.memberId)),
  });
}
