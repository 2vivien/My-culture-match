import { randomBytes, randomUUID } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { mapShareLinks } from './location.schema';
import type { CreateShareLinkInput } from './map-share-links.schemas';
import { hashShareToken, type SharedLinkDto } from './map-share-links.policy';

/**
 * Coordonnées stockées EXACTES : le point est choisi explicitement pour un destinataire.
 * Aucun snap ni rattachement au check-in courant (mécanisme distinct, #147).
 * Le token n'est renvoyé qu'ici, une seule fois ; la réponse publique ne le révèle pas.
 */
export async function createShareLink(userId: string, input: CreateShareLinkInput) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + input.durationMinutes * 60_000);
  const [row] = await db.insert(mapShareLinks).values({
    id: randomUUID(),
    tokenHash: hashShareToken(token),
    ownerId: userId,
    latitude: input.latitude,
    longitude: input.longitude,
    note: input.note ?? null,
    expiresAt,
  }).returning({ id: mapShareLinks.id });
  if (!row) throw AppError.badRequest('Le lien n’a pas pu être créé', 'SHARE_LINK_CREATE_FAILED');
  return { id: row.id, token, expiresAt: expiresAt.toISOString() };
}

/** `false` = 404 uniforme (inexistant OU appartenant à autrui) ; déjà révoqué = `true`. */
export async function revokeShareLink(userId: string, id: string): Promise<boolean> {
  const updated = await db.update(mapShareLinks).set({ revokedAt: new Date() })
    .where(and(eq(mapShareLinks.id, id), eq(mapShareLinks.ownerId, userId), isNull(mapShareLinks.revokedAt)))
    .returning({ id: mapShareLinks.id });
  if (updated.length > 0) return true;
  const owned = await db.select({ id: mapShareLinks.id }).from(mapShareLinks)
    .where(and(eq(mapShareLinks.id, id), eq(mapShareLinks.ownerId, userId))).limit(1);
  return owned.length > 0;
}

/** Expiration et révocation vérifiées à la lecture, même si la purge n'a pas tourné. */
export async function readSharedLink(token: string): Promise<SharedLinkDto | null> {
  const [row] = await db.select({
    displayName: schema.users.name,
    avatar: schema.users.avatar,
    note: mapShareLinks.note,
    latitude: mapShareLinks.latitude,
    longitude: mapShareLinks.longitude,
    expiresAt: mapShareLinks.expiresAt,
  }).from(mapShareLinks)
    .innerJoin(schema.users, eq(mapShareLinks.ownerId, schema.users.id))
    .where(and(
      eq(mapShareLinks.tokenHash, hashShareToken(token)),
      gt(mapShareLinks.expiresAt, new Date()),
      isNull(mapShareLinks.revokedAt),
    )).limit(1);
  if (!row) return null;
  return {
    owner: { displayName: row.displayName, avatar: row.avatar },
    note: row.note,
    latitude: row.latitude,
    longitude: row.longitude,
    expiresAt: row.expiresAt.toISOString(),
  };
}
