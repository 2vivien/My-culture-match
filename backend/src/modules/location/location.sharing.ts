import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { invalidateFollowSuggestionsCache } from '../follows/follow-suggestion.cache';
import { userLocationSettings } from './location.schema';
import { sharingOffPatch, sharingOnPatch, type Coordinates } from './location.sharing.patch';

/**
 * Point UNIQUE d'activation / désactivation du partage de position (PATCH /users/me/location et
 * PATCH /location/settings). Sans dépendance vers location.service / users.service, qui l'importent tous deux.
 * Les fonctions d'écriture acceptent une transaction : les deux chemins appellent le MÊME code SQL.
 */

export const locationSettingsCacheKey = (userId: string) => `location:settings:${userId}`;
const userCacheKey = (userId: string) => `user:${userId}`;
type Executor = Pick<typeof db, 'insert' | 'update'>;

/** Retire les caches qui reflètent l'état du partage (réglages, profil, suggestions de suivi). */
export async function invalidateLocationCaches(userId: string): Promise<void> {
  await Promise.all([
    redis.del(locationSettingsCacheKey(userId), userCacheKey(userId)),
    invalidateFollowSuggestionsCache([userId]),
  ]);
}

/** Crée la ligne de réglages si elle manque (valeurs par défaut de la base). Idempotent. */
export async function ensureLocationSettingsRow(userId: string, executor: Executor = db): Promise<void> {
  await executor.insert(userLocationSettings).values({ userId }).onConflictDoNothing({ target: userLocationSettings.userId });
}

/** Coupe le partage : purge coordonnées, horodatage et lieu des stories. À appeler avec le `tx`. */
export async function disableLocationSharing(userId: string, executor: Executor = db): Promise<void> {
  await executor.update(schema.users).set(sharingOffPatch(new Date())).where(eq(schema.users.id, userId));
  await executor.update(schema.stories).set({ placeLat: null, placeLon: null, placeLabel: null }).where(eq(schema.stories.userId, userId));
}

/** Active le partage ; les coordonnées (et leur horodatage) ne sont écrites que si elles sont fournies. À appeler avec le `tx`. */
export async function enableLocationSharing(userId: string, coords?: Partial<Coordinates>, executor: Executor = db): Promise<void> {
  await ensureLocationSettingsRow(userId, executor);
  await executor.update(schema.users).set(sharingOnPatch(coords, new Date())).where(eq(schema.users.id, userId));
}

/**
 * Opération complète pour un chemin qui ne fait que changer le partage : une transaction, puis
 * invalidations APRÈS commit. L'invalidation est volontairement retirée des primitives ci-dessus :
 * les deux routes l'appellent après leur propre transaction (qui écrit aussi d'autres tables).
 */
export async function setLocationSharing(userId: string, enabled: boolean, coords?: Partial<Coordinates>): Promise<void> {
  await db.transaction(async (tx) => {
    if (enabled) await enableLocationSharing(userId, coords, tx);
    else await disableLocationSharing(userId, tx);
  });
  await invalidateLocationCaches(userId);
}
