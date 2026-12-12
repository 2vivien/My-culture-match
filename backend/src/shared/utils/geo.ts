/**
 * Détection de résidence approximative par IP — une seule détection réussie
 * (à l'inscription en pratique), ensuite la valeur est figée.
 * La résidence n'est JAMAIS saisie par la personne (ni inscription, ni profil) :
 * elle vient uniquement de l'IP, sinon elle mentirait. Le fournisseur est
 * HTTPS, la clé de cache est hachée (jamais l'IP en clair) et le résultat est
 * stocké dans des champs dédiés, distincts des origines.
 */
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';

export interface GeoLookup {
  country?: string;
  region?: string;
  city?: string;
}

const CACHE_TTL = 60 * 60; // 1 h : l'IP n'est conservée que sous forme de hash
const LOCK_TTL = 10 * 60; // verrou anti-concurrence court

const cacheKey = (ip: string) => `geo:ip:${createHash('sha256').update(ip).digest('hex')}`;
const lockKey = (userId: string) => `geo:detecting:${userId}`;

const PRIVATE_IP = /^(10\.|127\.|192\.168\.|169\.254\.|100\.64\.|0\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc00::|fe80::|localhost)/i;

function isPublicIp(ip: string): boolean {
  return !PRIVATE_IP.test(ip);
}

/** Résout une IP en pays/région/ville via un fournisseur HTTPS. */
export async function lookupGeoByIp(ip: string): Promise<GeoLookup | null> {
  if (!ip || ip === 'unknown' || !isPublicIp(ip)) return null;

  const { redis } = await import('../../infrastructure/redis');
  const cached = await redis.get(cacheKey(ip));
  if (cached) {
    try {
      return JSON.parse(cached) as GeoLookup;
    } catch {
      // Cache corrompu : on le recalcule.
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2500);
  try {
    const res = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null; // quota (429), serveur indisponible, etc.

    const data = (await res.json()) as {
      success?: boolean;
      country?: string;
      region?: string;
      city?: string;
    };
    if (data.success !== true || typeof data.country !== 'string' || !data.country) return null;

    const geo: GeoLookup = {
      country: data.country,
      region: typeof data.region === 'string' && data.region ? data.region : undefined,
      city: typeof data.city === 'string' && data.city ? data.city : undefined,
    };
    await redis.set(cacheKey(ip), JSON.stringify(geo), 'EX', CACHE_TTL);
    return geo;
  } catch {
    // Silencieux : la géoloc IP est best-effort (timeout, VPN, réseau absent).
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Détecte la résidence depuis l'IP UNE seule fois : si `residenceDetectedAt`
 * est déjà renseigné, ne fait rien (aucun lookup aux connexions suivantes).
 * La première détection réussie écrase toute valeur précédente — y compris
 * une ancienne résidence déclarée (`user`, jamais détectée) — avec source
 * `ip` ; région/ville absentes du lookup deviennent null. Si le lookup échoue
 * (null, timeout, IP privée), ne touche à rien : on réessaiera plus tard,
 * jamais effacer sur un échec.
 * Ne touche jamais aux origines (`roots`).
 */
export async function detectLocationForUser(userId: string, ip?: string): Promise<void> {
  if (!ip || ip === 'unknown' || !isPublicIp(ip)) return;

  try {
    const [row] = await db
      .select({ residenceDetectedAt: schema.users.residenceDetectedAt })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    if (!row || row.residenceDetectedAt) return; // déjà détectée une fois : figée

    const { redis } = await import('../../infrastructure/redis');
    const lock = await redis.set(lockKey(userId), '1', 'EX', LOCK_TTL, 'NX');
    if (!lock) return;

    try {
      const geo = await lookupGeoByIp(ip);
      if (!geo?.country) return; // échec honnête : on ne touche à rien

      await db
        .update(schema.users)
        .set({
          residenceCountry: geo.country,
          residenceRegion: geo.region ?? null,
          residenceCity: geo.city ?? null,
          residenceSource: 'ip',
          residenceDetectedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(schema.users.id, userId));
    } finally {
      await redis.del(lockKey(userId));
    }
  } catch {
    // best-effort uniquement : aucun impact sur l'authentification
  }
}
