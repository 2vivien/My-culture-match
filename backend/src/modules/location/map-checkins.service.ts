import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { AppError } from '../../shared/utils/AppError';
import { mapCheckins } from './location.schema';
import { snapCheckinCoordinate, type CheckinPublishInput } from './map-checkins.schemas';
import { toCheckinDto } from './map-checkins.policy';
import { emitCheckinUpdate } from './map-checkins.realtime';

const DEFAULT_CHECKIN_DURATION_MINUTES = 1440;
const NOTE_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Publication = remplacement complet (y compris du seul message) et renouvellement de la durée choisie (défaut 24 h) ; la note expire après 24 h.
 * Une seule ligne par utilisateur : l'UPSERT sur la PK est atomique, pas de transaction nécessaire.
 */
export async function publishCheckin(userId: string, input: CheckinPublishInput) {
  // Arrondi déterministe AVANT écriture : jamais de jitter à la lecture.
  const latitude = snapCheckinCoordinate(input.latitude);
  const longitude = snapCheckinCoordinate(input.longitude);
  const expiresAt = new Date(Date.now() + (input.durationMinutes ?? DEFAULT_CHECKIN_DURATION_MINUTES) * 60000);
  const set = { latitude, longitude, note: input.note ?? null, noteExpiresAt: input.note ? new Date(Date.now() + NOTE_TTL_MS) : null, visibility: input.visibility, expiresAt, updatedAt: new Date() };
  const [row] = await db.insert(mapCheckins).values({ userId, ...set })
    .onConflictDoUpdate({ target: mapCheckins.userId, set }).returning();
  if (!row) throw AppError.badRequest('La présence n’a pas pu être publiée', 'CHECKIN_CREATE_FAILED');
  const [author] = await db.select({ name: schema.users.name, username: schema.users.username, avatar: schema.users.avatar })
    .from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!author) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');

  // Commit effectué : la notification ne peut pas publier un état qui serait rollbacké.
  await emitCheckinUpdate(userId, row.visibility, 'publish');
  return toCheckinDto({ ...row, ...author }, userId);
}

/** Suppression idempotente : `{deleted: false}` si aucune présence active/non active n'existe. */
export async function deleteMyCheckin(userId: string): Promise<{ deleted: boolean }> {
  const rows = await db.delete(mapCheckins).where(eq(mapCheckins.userId, userId))
    .returning({ visibility: mapCheckins.visibility });
  const deleted = rows.length > 0;
  if (deleted) await emitCheckinUpdate(userId, rows[0]!.visibility, 'delete');
  return { deleted };
}
