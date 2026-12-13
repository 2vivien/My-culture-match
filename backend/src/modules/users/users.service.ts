import { and, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { requiresConsent } from '../location/location.policy';
import { canRequestFollow, viewableFieldsFor } from '../consent/consent.service';
import { computeAge } from '../love/love.rules';
import { isAdult, MIN_AGE } from '../../shared/utils/age';
import { setLocationSharing } from '../location/location.sharing';
import type { ProfilePatchInput } from './users.schemas';
import type { SituationDetails } from '../../shared/utils/situation';
import { addFollower, removeFollower, followingKey } from '../feed/fanout';
import { createNotification } from '../notifications/notifications.service';
import { emitToUser } from '../../infrastructure/websocket';
import { env } from '../../config/env';
import { mediaBucket, minio } from '../../infrastructure/minio';
import { buildMediaBases, objectKeyFromUrl, thumbKeyFor } from './account.media';
import { getCachedFollowSuggestions } from '../follows/follow-suggestion.cache';
import { invalidateFollowSuggestionsCache } from '../follows/follow-suggestion.cache';
import type { FollowSuggestionDto } from '../follows/follow-suggestion.types';
import { recordProductEvent } from '../analytics/product-events.service';

export type { FollowSuggestionDto } from '../follows/follow-suggestion.types';

const USER_CACHE_TTL = 60 * 60; // 1h
const userCacheKey = (id: string) => `user:${id}`;
type FollowTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type FollowStatus = 'NONE' | 'PENDING' | 'ACCEPTED';

/** Invalide le profil mis en cache après une modification de relation. */
export function invalidateUserProfileCache(userId: string): Promise<number> {
  return redis.del(userCacheKey(userId));
}

/**
 * Profil public d'un utilisateur (jamais l'email). Forme alignée sur le
 * `CurrentUser` du frontend (`myculturematch-web`).
 */
export interface PublicUser {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  banner: string | null;
  avatarSeed: string | null;
  locale: string;
  level: number;
  glow: string;
  xp: number;
  location: string | null;
  residenceCountry: string | null;
  residenceRegion: string | null;
  residenceCity: string | null;
  residenceSource: string | null;
  country: string | null;
  region: string | null;
  gender: string | null;
  seeking: string | null;
  ethnicity?: string | null;
  village?: string | null;
  /** Liens sociaux : affichés uniquement là où le profil est consultable. */
  socialLinks?: Record<string, string> | null;
  age: number | null;
  /** Date de naissance uniquement sur le profil courant (jamais exposée aux autres). */
  birthdate?: string | null;
  roots: Record<string, unknown> | null;
  languages: string[] | null;
  intention: string | null;
  occupation: Record<string, unknown> | null;
  values: string[] | null;
  preference: string | null;
  diaspora: string | null;
  familyQuiz: string | null;
  situation: string | null;
  situationDetails: SituationDetails;
  criteria: string[] | null;
  bio: string | null;
  isPrivate?: boolean;
  postsCount: number;
  culturesCount: number;
  tribesCount: number;
  tribes: string[];
  followersCount?: number;
  followingCount?: number;
  isFollowing?: boolean;
  profileCompleted: boolean;
  createdAt: string;
}

function serializePublic(row: schema.User, tribeNames: string[], extra?: Partial<PublicUser>): PublicUser {
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    avatar: row.avatar,
    banner: row.banner,
    avatarSeed: row.avatarSeed,
    locale: row.locale,
    level: row.level,
    glow: row.glow,
    xp: row.xp,
    location: row.location,
    residenceCountry: row.residenceCountry,
    residenceRegion: row.residenceRegion,
    residenceCity: row.residenceCity,
    residenceSource: row.residenceSource,
    country: row.country,
    region: row.region,
    gender: row.gender,
    seeking: row.seeking,
    ethnicity: row.ethnicity,
    village: row.village,
    socialLinks: row.socialLinks,
    age: row.age,
    roots: (row.roots as Record<string, unknown>) ?? null,
    languages: row.languages ?? null,
    intention: row.intention,
    occupation: (row.occupation as Record<string, unknown>) ?? null,
    values: row.values ?? null,
    preference: row.preference,
    diaspora: row.diaspora,
    familyQuiz: row.familyQuiz,
    situation: row.situation,
    situationDetails: row.situationDetails,
    criteria: row.criteria ?? null,
    bio: row.bio,
    isPrivate: row.isPrivate,
    postsCount: row.postsCount,
    culturesCount: row.culturesCount,
    tribesCount: row.tribesCount,
    tribes: tribeNames,
    profileCompleted: row.profileCompleted,
    createdAt: row.createdAt.toISOString(),
    ...extra,
  };
}

/** Récupère la liste des noms de tribus d'un utilisateur (membres). */
async function fetchUserTribes(userId: string): Promise<string[]> {
  const rows = await db
    .select({ name: schema.tribes.name })
    .from(schema.tribeMembers)
    .innerJoin(schema.tribes, eq(schema.tribes.id, schema.tribeMembers.tribeId))
    .where(eq(schema.tribeMembers.userId, userId));
  return rows.map((r) => r.name);
}

async function findUser(userId: string): Promise<schema.User> {
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  return user;
}

async function cachedPublicUser(userId: string): Promise<PublicUser> {
  const cached = await redis.get(userCacheKey(userId));
  if (cached) {
    return JSON.parse(cached) as PublicUser;
  }

  const user = await findUser(userId);
  const tribes = await fetchUserTribes(userId);
  // Compteurs dénormalisés : aucun COUNT(*) à l'affichage d'un profil.
  const profile = serializePublic(user, tribes, {
    followersCount: user.followersCount,
    followingCount: user.followingCount,
  });
  await redis.set(userCacheKey(userId), JSON.stringify(profile), 'EX', USER_CACHE_TTL);
  return profile;
}

/** GET /api/users/me — profil courant complet (sans cache pour fraîcheur). */
export async function getCurrentUser(userId: string): Promise<PublicUser & { role: string }> {
  const user = await findUser(userId);
  const tribes = await fetchUserTribes(userId);
  // Le rôle n'est renvoyé qu'à la personne elle-même (pas dans le profil public) : sans lui, le front
  // écrasait le rôle de la session par « undefined » au chargement et l'entrée Admin disparaissait.
  return { ...serializePublic(user, tribes, { birthdate: user.birthdate?.toISOString().slice(0, 10) ?? null }), role: user.role };
}

/**
 * PATCH /api/users/me/location — partage de position (style Snap Map).
 * Active/désactive le partage et enregistre les dernières coordonnées.
 */
export async function updateLocation(
  userId: string,
  input: { latitude?: number; longitude?: number; enabled?: boolean; consent?: boolean },
): Promise<{ success: true; latitude: number | null; longitude: number | null; locationSharingEnabled: boolean }> {
  const enabled = input.enabled ?? true;

  if (enabled) {
    // Envoyer des coordonnées n'équivaut pas à consentir : l'activation initiale doit être explicite.
    const [me] = await db.select({ on: schema.users.locationSharingEnabled }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    if (requiresConsent({ currentlyEnabled: Boolean(me?.on), wantsEnabled: true, consent: input.consent === true })) {
      throw AppError.badRequest('Active le partage de position explicitement (consent: true)', 'LOCATION_CONSENT_REQUIRED');
    }
  }

  if (!enabled) {
    await setLocationSharing(userId, false);
    return { success: true, latitude: null, longitude: null, locationSharingEnabled: false };
  }

  await setLocationSharing(userId, true, { latitude: input.latitude, longitude: input.longitude });
  const hasCoords = Number.isFinite(input.latitude) && Number.isFinite(input.longitude);
  return { success: true, latitude: hasCoords ? (input.latitude as number) : null, longitude: hasCoords ? (input.longitude as number) : null, locationSharingEnabled: true };
}

/** Distance Haversine en km entre deux points. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** GET /api/users/:id — profil public (mis en cache 1h, hors champs liés au viewer). */
export async function getPublicUser(userId: string, viewerId?: string): Promise<PublicUser> {
  const profile = await cachedPublicUser(userId);
  if (!viewerId || viewerId === userId) return profile;

  const [followRow] = await db
    .select({ status: schema.follows.status })
    .from(schema.follows)
    .where(and(eq(schema.follows.followerId, viewerId), eq(schema.follows.followingId, userId)))
    .limit(1);
  return { ...profile, isFollowing: followRow?.status === 'ACCEPTED' };
}

/**
 * Nettoie l'ancien avatar et ses variantes après la nouvelle association.
 * Une URL externe ou un objet appartenant à un tiers n'est jamais supprimé.
 */
async function cleanupReplacedAvatar(userId: string, previous: string | null, next: string | null): Promise<void> {
  if (!previous || previous === next) return;
  const bases = buildMediaBases({
    endpoint: env.MINIO_ENDPOINT,
    port: env.MINIO_PORT,
    useSSL: env.MINIO_USE_SSL,
    bucket: env.MINIO_BUCKET_NAME,
    publicBaseUrl: env.MEDIA_PUBLIC_URL,
  });
  const key = objectKeyFromUrl(previous, userId, bases);
  if (!key) return;
  const segments = key.split('/');
  const dir = segments.slice(0, -1).join('/');
  const base = (segments.at(-1) ?? '').replace(/\.[^.]+$/, '');
  const keys = [key, `${dir}/${base}-main.webp`, `${dir}/${base}-crop.webp`, thumbKeyFor('avatar', userId)];
  await Promise.allSettled(keys.map((name) => minio.removeObject(mediaBucket, name)));
}

/** PATCH /api/users/me — met à jour les champs ProfileDetails fournis. */
export async function updateProfile(userId: string, patch: ProfilePatchInput): Promise<PublicUser> {
  const [before] = await db
    .select({ avatar: schema.users.avatar })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  const { birthdate, ...rest } = patch;
  const values: Record<string, unknown> = { ...rest, updatedAt: new Date() };
  // Résidence jamais inscriptible via l'API (IP uniquement, geo.ts) : défense
  // en profondeur sur le spread, même si un appelant contourne le schéma.
  delete values.residenceCountry;
  delete values.residenceRegion;
  delete values.residenceCity;
  delete values.residenceSource;
  delete values.residenceDetectedAt;
  // social_links est NOT NULL avec une valeur par défaut : on efface avec {}.
  if (Object.prototype.hasOwnProperty.call(values, 'socialLinks') && values.socialLinks === null) {
    values.socialLinks = {};
  }
  if (Object.prototype.hasOwnProperty.call(values, 'situationDetails') && values.situationDetails === null) {
    values.situationDetails = {};
  }
  if (birthdate) {
    const date = new Date(birthdate);
    if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) {
      throw AppError.badRequest('Date de naissance invalide', 'INVALID_BIRTHDATE');
    }
    // Même règle métier que l'inscription : aucune mise à jour ne peut
    // faire passer un compte sous l'âge minimum.
    if (!isAdult(date)) {
      throw AppError.forbidden(`Vous devez avoir au moins ${MIN_AGE} ans`, 'UNDERAGE');
    }
    values.birthdate = date;
    values.age = computeAge(date);
  }
  const [updated] = await db
    .update(schema.users)
    .set(values)
    .where(eq(schema.users.id, userId))
    .returning();

  if (!updated) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');

  await cleanupReplacedAvatar(userId, before?.avatar ?? null, updated.avatar);
  await redis.del(userCacheKey(userId));
  await invalidateFollowSuggestionsCache([userId]);

  const tribes = await fetchUserTribes(userId);
  return serializePublic(updated, tribes);
}

// ── Follow / Unfollow ──────────────────────────────────────

/** Rafraîchit le feed suivant avec les derniers posts publiés de l'auteur. */
async function backfillFollowingFeed(followerId: string, authorId: string): Promise<void> {
  const rows = await db
    .select({ id: schema.posts.id, createdAt: schema.posts.createdAt })
    .from(schema.posts)
    .where(and(eq(schema.posts.authorId, authorId), eq(schema.posts.status, 'published')))
    .orderBy(desc(schema.posts.createdAt))
    .limit(100);

  if (rows.length === 0) return;
  const pipe = redis.multi();
  for (const post of rows) {
    pipe.zadd(followingKey(followerId), post.createdAt.getTime(), post.id);
  }
  await pipe.exec();
}

/** Incrémente/décrémente les compteurs de façon atomique, dans la transaction. */
async function moveCounters(tx: FollowTx, followerId: string, targetId: string, delta: 1 | -1): Promise<void> {
  if (delta === 1) {
    await tx.update(schema.users).set({ followingCount: sql`${schema.users.followingCount} + 1` }).where(eq(schema.users.id, followerId));
    await tx.update(schema.users).set({ followersCount: sql`${schema.users.followersCount} + 1` }).where(eq(schema.users.id, targetId));
  } else {
    await tx.update(schema.users).set({ followingCount: sql`greatest(${schema.users.followingCount} - 1, 0)` }).where(eq(schema.users.id, followerId));
    await tx.update(schema.users).set({ followersCount: sql`greatest(${schema.users.followersCount} - 1, 0)` }).where(eq(schema.users.id, targetId));
  }
}

/** Effets de bord post-commit : fanout du feed, notifications et cache. */
async function afterAccepted(followerId: string, targetId: string, notify: boolean): Promise<void> {
  await addFollower(targetId, followerId);
  await backfillFollowingFeed(followerId, targetId);
  if (notify) {
    await createNotification({ userId: targetId, actorId: followerId, type: 'request', action: 'follow', target: followerId });
    emitToUser(targetId, 'follow:new', { userId: followerId });
  }
  await invalidateUserProfileCache(followerId);
  await invalidateUserProfileCache(targetId);
}

async function afterRemoved(followerId: string, targetId: string): Promise<void> {
  await removeFollower(targetId, followerId);
  const rows = await db.select({ id: schema.posts.id }).from(schema.posts).where(eq(schema.posts.authorId, targetId)).limit(200);
  if (rows.length > 0) await redis.zrem(followingKey(followerId), ...rows.map((r) => r.id));
  await invalidateUserProfileCache(followerId);
  await invalidateUserProfileCache(targetId);
}

/** POST /api/users/:id/follow — suit (public) ou demande (privé) et backfill son feed. */
export async function followUser(followerId: string, targetId: string): Promise<{ status: FollowStatus; following: boolean }> {
  if (followerId === targetId) throw AppError.badRequest('Impossible de se suivre soi-même', 'SELF_FOLLOW');

  let created: FollowStatus | null = null;
  let inserted = false;
  await db.transaction(async (tx) => {
    const [target] = await tx.select({ id: schema.users.id, isPrivate: schema.users.isPrivate }).from(schema.users).where(eq(schema.users.id, targetId)).limit(1);
    if (!target) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');

    const [blocked] = await tx.select({ blockerId: schema.blocks.blockerId }).from(schema.blocks).where(
      or(and(eq(schema.blocks.blockerId, followerId), eq(schema.blocks.blockedId, targetId)),
         and(eq(schema.blocks.blockerId, targetId), eq(schema.blocks.blockedId, followerId))),
    ).limit(1);
    if (blocked) throw AppError.forbidden('Action impossible avec ce compte', 'BLOCKED');

    const [existing] = await tx.select({ status: schema.follows.status }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, followerId), eq(schema.follows.followingId, targetId))).limit(1);
    if (existing) { created = existing.status as FollowStatus; return; }

    // Préférence de réception de la cible (requestVisibility, #376) : même règle
    // que le filtre des suggestions. Une relation existante ci-dessus reste
    // idempotente ; seule une création est refusée ici.
    if (!(await canRequestFollow(followerId, targetId))) {
      throw AppError.forbidden('Cette personne n’accepte pas les demandes de suivi', 'FOLLOW_REQUESTS_CLOSED');
    }

    const status: FollowStatus = target.isPrivate ? 'PENDING' : 'ACCEPTED';
    // .returning() distingue une insertion réelle d'un conflit concurrent
    // (onConflictDoNothing sans returning ne le permet pas) : sans confirmation,
    // ni compteurs ni effets de bord ne doivent partir (#357).
    const insertedRows = await tx.insert(schema.follows).values({ followerId, followingId: targetId, status, updatedAt: new Date() })
      .onConflictDoNothing().returning({ followerId: schema.follows.followerId });
    if (insertedRows.length === 0) {
      const [concurrent] = await tx.select({ status: schema.follows.status }).from(schema.follows)
        .where(and(eq(schema.follows.followerId, followerId), eq(schema.follows.followingId, targetId))).limit(1);
      if (concurrent) created = concurrent.status as FollowStatus;
      return;
    }
    inserted = true;
    if (status === 'ACCEPTED') await moveCounters(tx, followerId, targetId, 1);
    created = status;
  });

  // Un seul événement par suivi réellement créé (pas de doublon sur un clic répété).
  if (inserted && created) await recordProductEvent(followerId, 'follow_sent', { status: created });
  // Les effets (fanout, notification) ne partent que si cette requête a créé la relation (#357).
  if (inserted && created === 'ACCEPTED') await afterAccepted(followerId, targetId, true);
  if (inserted && created === 'PENDING') {
    await createNotification({ userId: targetId, actorId: followerId, type: 'request', action: 'follow_request', target: followerId });
    emitToUser(targetId, 'follow:request', { userId: followerId });
    await invalidateUserProfileCache(followerId);
    await invalidateUserProfileCache(targetId);
  }
  await invalidateFollowSuggestionsCache([followerId, targetId]);
  return { status: created ?? 'NONE', following: created === 'ACCEPTED' };
}

/** DELETE /api/users/:id/follow — se désabonner ou annuler une demande. */
export async function unfollowUser(followerId: string, targetId: string): Promise<{ status: FollowStatus; following: boolean }> {
  let removed: FollowStatus | null = null;
  await db.transaction(async (tx) => {
    const rows = await tx.delete(schema.follows)
      .where(and(eq(schema.follows.followerId, followerId), eq(schema.follows.followingId, targetId)))
      .returning({ status: schema.follows.status });
    if (rows[0]) {
      removed = rows[0].status as FollowStatus;
      if (removed === 'ACCEPTED') await moveCounters(tx, followerId, targetId, -1);
    }
  });
  if (removed === 'ACCEPTED') await afterRemoved(followerId, targetId);
  else if (removed === 'PENDING') {
    await invalidateUserProfileCache(followerId);
    await invalidateUserProfileCache(targetId);
  }
  await invalidateFollowSuggestionsCache([followerId, targetId]);
  return { status: 'NONE', following: false };
}

/** POST /api/follows/requests/:id/accept — accepte une demande reçue. */
export async function acceptFollowRequest(currentUserId: string, requesterId: string): Promise<{ success: true }> {
  let accepted = false;
  await db.transaction(async (tx) => {
    const rows = await tx.update(schema.follows)
      .set({ status: 'ACCEPTED', updatedAt: new Date() })
      .where(and(eq(schema.follows.followerId, requesterId), eq(schema.follows.followingId, currentUserId), eq(schema.follows.status, 'PENDING')))
      .returning({ followerId: schema.follows.followerId });
    if (rows.length > 0) { accepted = true; await moveCounters(tx, requesterId, currentUserId, 1); }
  });
  if (!accepted) throw AppError.notFound('Demande introuvable', 'FOLLOW_REQUEST_NOT_FOUND');
  await recordProductEvent(currentUserId, 'follow_accepted', {});
  await afterAccepted(requesterId, currentUserId, false);
  await createNotification({ userId: requesterId, actorId: currentUserId, type: 'request', action: 'accept', target: currentUserId });
  emitToUser(requesterId, 'follow:accepted', { userId: currentUserId });
  await invalidateFollowSuggestionsCache([currentUserId, requesterId]);
  return { success: true };
}

/** DELETE /api/follows/requests/:id — refuse silencieusement une demande. */
export async function declineFollowRequest(currentUserId: string, requesterId: string): Promise<{ success: true }> {
  const rows = await db.delete(schema.follows).where(and(
    eq(schema.follows.followerId, requesterId), eq(schema.follows.followingId, currentUserId), eq(schema.follows.status, 'PENDING'),
  )).returning({ followerId: schema.follows.followerId });
  if (rows.length === 0) throw AppError.notFound('Demande introuvable', 'FOLLOW_REQUEST_NOT_FOUND');
  await recordProductEvent(currentUserId, 'follow_declined', {});
  await invalidateUserProfileCache(requesterId);
  await invalidateUserProfileCache(currentUserId);
  await invalidateFollowSuggestionsCache([currentUserId, requesterId]);
  return { success: true };
}

/** GET /api/follows/status/:id — état de la relation pour un bouton intelligent. */
export async function getFollowState(viewerId: string, targetId: string): Promise<{ status: FollowStatus; isFollowingMe: boolean; isPrivate: boolean }> {
  const [target] = await db.select({ isPrivate: schema.users.isPrivate }).from(schema.users).where(eq(schema.users.id, targetId)).limit(1);
  if (!target) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  const rows = await db.select({ followerId: schema.follows.followerId, followingId: schema.follows.followingId, status: schema.follows.status })
    .from(schema.follows)
    .where(or(
      and(eq(schema.follows.followerId, viewerId), eq(schema.follows.followingId, targetId)),
      and(eq(schema.follows.followerId, targetId), eq(schema.follows.followingId, viewerId)),
    ));
  const mine = rows.find((r) => r.followerId === viewerId && r.followingId === targetId);
  const theirs = rows.find((r) => r.followerId === targetId && r.followingId === viewerId);
  return { status: (mine?.status ?? 'NONE') as FollowStatus, isFollowingMe: theirs?.status === 'ACCEPTED', isPrivate: target.isPrivate };
}

export interface FollowStateBatchItem {
  userId: string;
  status: FollowStatus;
  isFollowingMe: boolean;
  isPrivate: boolean;
}

/** Borne du batch de statuts (carte des présences) : une seule paire de requêtes quel que soit le nombre de présences affichées. */
export const MAX_FOLLOW_STATE_BATCH = 50;

/**
 * GET /api/follows/statuses?ids=… — même projection que getFollowState, en lot borné.
 * Les ids inconnus sont omis (l'appelant les traite comme NONE).
 */
export async function getFollowStates(viewerId: string, targetIds: string[]): Promise<{ states: FollowStateBatchItem[] }> {
  const ids = [...new Set(targetIds)].filter((id) => id && id !== viewerId);
  if (ids.length > MAX_FOLLOW_STATE_BATCH) {
    throw AppError.badRequest(`Batch limité à ${MAX_FOLLOW_STATE_BATCH} identifiants`, 'FOLLOW_STATUS_BATCH_TOO_LARGE');
  }
  if (ids.length === 0) return { states: [] };
  const [targets, rows] = await Promise.all([
    db.select({ id: schema.users.id, isPrivate: schema.users.isPrivate })
      .from(schema.users).where(inArray(schema.users.id, ids)),
    db.select({ followerId: schema.follows.followerId, followingId: schema.follows.followingId, status: schema.follows.status })
      .from(schema.follows)
      .where(or(
        and(eq(schema.follows.followerId, viewerId), inArray(schema.follows.followingId, ids)),
        and(inArray(schema.follows.followerId, ids), eq(schema.follows.followingId, viewerId)),
      )),
  ]);
  const mine = new Map(rows.filter((r) => r.followerId === viewerId).map((r) => [r.followingId, r.status]));
  const theirs = new Map(rows.filter((r) => r.followingId === viewerId).map((r) => [r.followerId, r.status]));
  return {
    states: targets.map((t) => ({
      userId: t.id,
      status: (mine.get(t.id) ?? 'NONE') as FollowStatus,
      isFollowingMe: theirs.get(t.id) === 'ACCEPTED',
      isPrivate: t.isPrivate,
    })),
  };
}

export interface FollowRequestDto {
  id: string; name: string; username: string; avatar: string | null;
  isPrivate: boolean; myFollowStatus: FollowStatus; mutualCount: number;
  mutualUsername: string | null; createdAt: string; country: string | null;
}

/** GET /api/follows/requests — demandes en attente (+ 2 avatars pour la bannière). */
export async function getFollowRequests(currentUserId: string): Promise<{ requests: FollowRequestDto[]; count: number; avatars: string[] }> {
  const pending = await db.select({ requesterId: schema.follows.followerId, createdAt: schema.follows.createdAt })
    .from(schema.follows)
    .where(and(eq(schema.follows.followingId, currentUserId), eq(schema.follows.status, 'PENDING')))
    .orderBy(desc(schema.follows.createdAt)).limit(50);
  if (pending.length === 0) return { requests: [], count: 0, avatars: [] };

  const ids = pending.map((r) => r.requesterId);
  const [profiles, myFollows, myFollowing, access] = await Promise.all([
    db.select({ id: schema.users.id, name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar, isPrivate: schema.users.isPrivate, country: schema.users.country })
      .from(schema.users).where(inArray(schema.users.id, ids)),
    db.select({ followingId: schema.follows.followingId, status: schema.follows.status }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, currentUserId), inArray(schema.follows.followingId, ids))),
    db.select({ followingId: schema.follows.followingId }).from(schema.follows)
      .where(and(eq(schema.follows.followerId, currentUserId), eq(schema.follows.status, 'ACCEPTED'))).limit(100),
    viewableFieldsFor(currentUserId, ids),
  ]);
  const myFollowingIds = myFollowing.map((r) => r.followingId);
  const mutuals = new Map<string, { count: number; username: string }>();
  if (myFollowingIds.length > 0) {
    const rows = await db.select({ followerId: schema.follows.followerId, followingId: schema.follows.followingId })
      .from(schema.follows)
      .where(and(eq(schema.follows.status, 'ACCEPTED'), inArray(schema.follows.followerId, myFollowingIds), inArray(schema.follows.followingId, ids)));
    const names = new Map<string, string>();
    if (rows.length > 0) {
      const known = await db.select({ id: schema.users.id, username: schema.users.username }).from(schema.users).where(inArray(schema.users.id, myFollowingIds));
      known.forEach((u) => names.set(u.id, u.username));
    }
    for (const row of rows) {
      const entry = mutuals.get(row.followingId) ?? { count: 0, username: '' };
      entry.count += 1;
      if (!entry.username) entry.username = names.get(row.followerId) ?? '';
      mutuals.set(row.followingId, entry);
    }
  }

  const requests = profiles.map((p) => {
    const mutual = mutuals.get(p.id);
    const visible = access.get(p.id);
    // Profil masqué ⇒ demande neutralisée entièrement (#372) : pays et relations
    // communes ne doivent pas fuiter alors que le profil est invisible, même si
    // countryVisibility vaut « everyone ». L'avatar relève en plus de photos.
    const canSeeProfile = visible?.profile ?? false;
    return {
      id: p.id,
      name: canSeeProfile ? p.name : 'Utilisateur',
      username: canSeeProfile ? p.username : 'user',
      avatar: canSeeProfile && visible?.photos ? p.avatar : null,
      isPrivate: p.isPrivate,
      myFollowStatus: (myFollows.find((f) => f.followingId === p.id)?.status ?? 'NONE') as FollowStatus,
      mutualCount: canSeeProfile ? (mutual?.count ?? 0) : 0,
      mutualUsername: canSeeProfile ? (mutual?.username || null) : null,
      country: canSeeProfile && visible?.country ? p.country : null,
      createdAt: pending.find((r) => r.requesterId === p.id)!.createdAt.toISOString(),
    };
  });
  return { requests, count: requests.length, avatars: requests.slice(0, 2).map((r) => r.avatar ?? '') };
}

/** GET /api/follows/suggestions — classement délégué au moteur Follow. */
export async function getFollowSuggestions(currentUserId: string): Promise<{ suggestions: FollowSuggestionDto[] }> {
  return getCachedFollowSuggestions(currentUserId);
}

/** POST /api/follows/suggestions/:id/dismiss — masque définitivement la suggestion. */
export async function dismissFollowSuggestion(userId: string, targetId: string): Promise<{ success: true }> {
  await db.insert(schema.dismissedSuggestions).values({ userId, dismissedUserId: targetId }).onConflictDoNothing();
  await invalidateFollowSuggestionsCache([userId]);
  return { success: true };
}

/** PATCH /api/follows/me/privacy — passer en public approuve toutes les demandes en attente. */
export async function setAccountPrivacy(userId: string, isPrivate: boolean): Promise<{ isPrivate: boolean; promoted: number }> {
  let promotedIds: string[] = [];
  await db.transaction(async (tx) => {
    await tx.update(schema.users).set({ isPrivate, updatedAt: new Date() }).where(eq(schema.users.id, userId));
    if (isPrivate) return;
    const pending = await tx.select({ followerId: schema.follows.followerId }).from(schema.follows)
      .where(and(eq(schema.follows.followingId, userId), eq(schema.follows.status, 'PENDING')));
    if (pending.length === 0) return;
    await tx.update(schema.follows).set({ status: 'ACCEPTED', updatedAt: new Date() })
      .where(and(eq(schema.follows.followingId, userId), eq(schema.follows.status, 'PENDING')));
    for (const row of pending) await moveCounters(tx, row.followerId, userId, 1);
    promotedIds = pending.map((row) => row.followerId);
  });
  for (const followerId of promotedIds) {
    await afterAccepted(followerId, userId, false);
    await createNotification({ userId: followerId, actorId: userId, type: 'request', action: 'accept', target: userId });
  }
  await invalidateUserProfileCache(userId);
  await invalidateFollowSuggestionsCache([userId, ...promotedIds]);
  return { isPrivate, promoted: promotedIds.length };
}

/** POST /api/follows/:id/block — bloque et supprime les relations dans les deux sens. */
export async function blockFollowUser(blockerId: string, blockedId: string): Promise<{ success: true }> {
  if (blockerId === blockedId) throw AppError.badRequest('Action impossible sur soi-même', 'SELF_BLOCK');
  let removed = false;
  await db.transaction(async (tx) => {
    await tx.insert(schema.blocks).values({ blockerId, blockedId }).onConflictDoNothing();
    const outgoing = await tx.delete(schema.follows).where(and(eq(schema.follows.followerId, blockerId), eq(schema.follows.followingId, blockedId))).returning({ status: schema.follows.status });
    const incoming = await tx.delete(schema.follows).where(and(eq(schema.follows.followerId, blockedId), eq(schema.follows.followingId, blockerId))).returning({ status: schema.follows.status });
    if (outgoing[0]?.status === 'ACCEPTED') await moveCounters(tx, blockerId, blockedId, -1);
    if (incoming[0]?.status === 'ACCEPTED') await moveCounters(tx, blockedId, blockerId, -1);
    removed = outgoing.length > 0 || incoming.length > 0;
  });
  if (removed) { await afterRemoved(blockerId, blockedId); await afterRemoved(blockedId, blockerId); }
  await invalidateUserProfileCache(blockerId);
  await invalidateUserProfileCache(blockedId);
  await invalidateFollowSuggestionsCache([blockerId, blockedId]);
  return { success: true };
}

export interface FollowListDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  createdAt: string;
  country: string | null;
  isPrivate: boolean;
  myFollowStatus: FollowStatus;
  isFollowingMe: boolean;
}

/** Curseur stable : date + identifiant, pour ne pas sauter les lignes de même timestamp. */
function parseFollowCursor(raw?: string): { at: Date; id: string } | null {
  if (!raw) return null;
  const [date, id] = raw.split('|');
  if (!date) return null;
  const at = new Date(date);
  if (Number.isNaN(at.getTime())) return null;
  return { at, id: id ?? '' };
}

/** GET /api/follows/(followers|following)/:id — pagination par curseur stable. */
export async function listFollows(userId: string, direction: 'followers' | 'following', viewerId: string, cursor?: string, limit = 30): Promise<{ items: FollowListDto[]; nextCursor: string | null }> {
  const targetCol = direction === 'followers' ? schema.follows.followingId : schema.follows.followerId;
  const otherCol = direction === 'followers' ? schema.follows.followerId : schema.follows.followingId;
  const parsed = parseFollowCursor(cursor);
  const rows = await db.select({
    id: schema.users.id, name: schema.users.name, username: schema.users.username,
    avatar: schema.users.avatar, createdAt: schema.follows.createdAt,
    country: schema.users.country, isPrivate: schema.users.isPrivate,
  })
    .from(schema.follows)
    .innerJoin(schema.users, eq(schema.users.id, otherCol))
    .where(and(
      eq(targetCol, userId),
      eq(schema.follows.status, 'ACCEPTED'),
      parsed ? or(
        lt(schema.follows.createdAt, parsed.at),
        parsed.id ? and(eq(schema.follows.createdAt, parsed.at), lt(otherCol, parsed.id)) : undefined,
      ) : undefined,
    ))
    .orderBy(desc(schema.follows.createdAt), desc(otherCol)).limit(limit + 1);
  const page = rows.slice(0, limit);
  const ids = page.map((r) => r.id);
  const blocks = ids.length > 0
    ? await db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId }).from(schema.blocks).where(or(
        and(eq(schema.blocks.blockerId, viewerId), inArray(schema.blocks.blockedId, ids)),
        and(eq(schema.blocks.blockedId, viewerId), inArray(schema.blocks.blockerId, ids)),
      ))
    : [];
  const hidden = new Set(blocks.map((b) => (b.blockerId === viewerId ? b.blockedId : b.blockerId)));
  const outgoing = ids.length > 0
    ? await db.select({ otherId: schema.follows.followingId, status: schema.follows.status }).from(schema.follows)
        .where(and(eq(schema.follows.followerId, viewerId), inArray(schema.follows.followingId, ids)))
    : [];
  const incoming = ids.length > 0
    ? await db.select({ otherId: schema.follows.followerId }).from(schema.follows)
        .where(and(eq(schema.follows.followingId, viewerId), inArray(schema.follows.followerId, ids)))
    : [];
  const myStatus = new Map(outgoing.map((f) => [f.otherId, f.status as FollowStatus]));
  const followedBy = new Set(incoming.map((f) => f.otherId));
  const items = page
    .filter((r) => !hidden.has(r.id))
    .map((r) => ({
      id: r.id, name: r.name, username: r.username, avatar: r.avatar,
      createdAt: r.createdAt.toISOString(), country: r.country,
      isPrivate: r.isPrivate,
      myFollowStatus: myStatus.get(r.id) ?? 'NONE',
      isFollowingMe: followedBy.has(r.id),
    }));
  const permissions = await viewableFieldsFor(viewerId, items.map((item) => item.id));
  const visibleItems = items.map((item) => (
    permissions.get(item.id)?.country ? item : { ...item, country: null }
  ));
  const last = page[page.length - 1];
  return {
    items: visibleItems,
    nextCursor: rows.length > limit && last ? `${last.createdAt.toISOString()}|${last.id}` : null,
  };
}

/** Récupère les IDs des utilisateurs suivis (pour tri de feed éventuel). */
export async function getFollowingIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ followingId: schema.follows.followingId })
    .from(schema.follows)
    .where(eq(schema.follows.followerId, userId));
  return rows.map((r) => r.followingId);
}
