import { and, eq, gt, gte, inArray, lte } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { blockedBetween, boundingBox, mutualFollowIds } from './location.service';

const NOTE_TTL_MS = 24 * 60 * 60 * 1000;
const NOTE_RADIUS_KM = 25;

export interface MapNoteDto {
  id: string;
  userId: string;
  author: { id: string; name: string; username: string; avatar: string | null };
  text: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  expiresAt: string;
}

/** POST /location/notes — note éphémère visible 24 h par mes amis mutuels. */
export async function createMapNote(userId: string, input: { text: string; latitude: number; longitude: number }): Promise<MapNoteDto> {
  const text = input.text.trim();
  if (!text || text.length > 280) throw AppError.badRequest('La note doit contenir entre 1 et 280 caractères', 'NOTE_INVALID');
  // 0,0 est un point valide : on borne et on vérifie la finitude, sans fallback arbitraire côté serveur.
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90
    || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) {
    throw AppError.badRequest('Coordonnées invalides', 'NOTE_INVALID_COORDINATES');
  }
  const expiresAt = new Date(Date.now() + NOTE_TTL_MS);
  const [row] = await db.insert(schema.mapNotes).values({
    userId, text, latitude: input.latitude, longitude: input.longitude, expiresAt,
  }).returning();
  if (!row) throw AppError.badRequest('La note n’a pas pu être créée', 'NOTE_CREATE_FAILED');
  // Même jointure que la relecture GET : l'auteur complet est renvoyé dès la création.
  const [author] = await db.select({ name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!author) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  return {
    id: row.id, userId: row.userId, text: row.text, latitude: row.latitude, longitude: row.longitude,
    author: { id: userId, ...author },
    createdAt: row.createdAt.toISOString(), expiresAt: row.expiresAt.toISOString(),
  };
}

/** GET /location/notes — notes actives des amis mutuels dans la zone. */
export async function listMapNotes(userId: string, origin?: { latitude: number; longitude: number }): Promise<{ notes: MapNoteDto[] }> {
  let center = origin;
  if (!center) {
    const [viewer] = await db.select({ latitude: schema.users.latitude, longitude: schema.users.longitude })
      .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
    if (viewer?.latitude !== null && viewer?.latitude !== undefined && viewer?.longitude !== null && viewer?.longitude !== undefined) {
      center = { latitude: viewer.latitude, longitude: viewer.longitude };
    }
  }
  if (!center) return { notes: [] };

  const [friends, blocked] = await Promise.all([mutualFollowIds(userId), blockedBetween(userId)]);
  friends.add(userId);
  for (const id of blocked) friends.delete(id);
  if (friends.size === 0) return { notes: [] };

  const { minLat, maxLat, minLon, maxLon } = boundingBox(center.latitude, center.longitude, NOTE_RADIUS_KM);
  const rows = await db.select({
    id: schema.mapNotes.id, userId: schema.mapNotes.userId, text: schema.mapNotes.text,
    latitude: schema.mapNotes.latitude, longitude: schema.mapNotes.longitude,
    createdAt: schema.mapNotes.createdAt, expiresAt: schema.mapNotes.expiresAt,
    name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar,
  }).from(schema.mapNotes)
    .innerJoin(schema.users, eq(schema.users.id, schema.mapNotes.userId))
    .where(and(
      gt(schema.mapNotes.expiresAt, new Date()),
      inArray(schema.mapNotes.userId, [...friends]),
      gte(schema.mapNotes.latitude, minLat), lte(schema.mapNotes.latitude, maxLat),
      gte(schema.mapNotes.longitude, minLon), lte(schema.mapNotes.longitude, maxLon),
    ))
    .orderBy(schema.mapNotes.createdAt)
    .limit(100);

  return {
    notes: rows.map((r) => ({
      id: r.id, userId: r.userId, text: r.text, latitude: r.latitude, longitude: r.longitude,
      author: { id: r.userId, name: r.name, username: r.username, avatar: r.avatar },
      createdAt: r.createdAt.toISOString(), expiresAt: r.expiresAt.toISOString(),
    })),
  };
}

/** DELETE /location/notes/:id — seul l'auteur peut retirer sa note. */
export async function deleteMapNote(userId: string, noteId: string): Promise<{ success: true }> {
  const rows = await db.delete(schema.mapNotes)
    .where(and(eq(schema.mapNotes.id, noteId), eq(schema.mapNotes.userId, userId)))
    .returning({ id: schema.mapNotes.id });
  if (rows.length === 0) throw AppError.notFound('Note introuvable', 'NOTE_NOT_FOUND');
  return { success: true };
}
