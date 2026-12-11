import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { userLocationSettings } from './location.schema';
import { AppError } from '../../shared/utils/AppError';
import { scheduleNearbyNotifications } from './location.nearby-notify.service';
import { emitNearbyUpdateToVisibleNeighbors } from './location.service';

export async function updateLocationHeartbeat(userId: string, latitude: number, longitude: number) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw AppError.badRequest('Coordonnées GPS invalides', 'INVALID_COORDINATES');
  }

  const [current] = await db.select({
    sharingEnabled: schema.users.locationSharingEnabled,
    ghostMode: userLocationSettings.ghostMode,
    visibility: userLocationSettings.visibility,
    audienceMode: userLocationSettings.audienceMode,
    expiresAt: userLocationSettings.expiresAt,
  })
    .from(schema.users).leftJoin(userLocationSettings, eq(userLocationSettings.userId, schema.users.id))
    .where(eq(schema.users.id, userId)).limit(1);
  if (!current) throw AppError.notFound('Utilisateur introuvable', 'USER_NOT_FOUND');
  if (!current.sharingEnabled || current.ghostMode) throw AppError.forbidden('Le partage de localisation est désactivé', 'LOCATION_NOT_SHARED');

  // Un seul horodatage pour l'écriture et l'émission : le heartbeat accepté est frais par construction.
  const now = new Date();
  await db.update(schema.users).set({ latitude, longitude, locationUpdatedAt: now, updatedAt: now }).where(eq(schema.users.id, userId));

  // Ne prévient que les voisins qui peuvent réellement voir l'émetteur (blocages, audience, visibilité, rayon, fraîcheur).
  await emitNearbyUpdateToVisibleNeighbors(userId, {
    id: userId,
    latitude,
    longitude,
    locationUpdatedAt: now,
    visibility: current.visibility,
    audienceMode: current.audienceMode,
    ghost: current.ghostMode,
    expiresAt: current.expiresAt,
  });
  // Notification discrète « près de toi » : asynchrone, non bloquante, jamais bloquante pour la réponse.
  scheduleNearbyNotifications(userId, latitude, longitude);
  return { success: true, updatedAt: new Date().toISOString() };
}
