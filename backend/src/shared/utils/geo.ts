/**
 * Détection de résidence approximative par IP — best-effort, une seule fois.
 * Le fournisseur est HTTPS, la clé de cache est hachée (jamais l'IP en clair)
 * et le résultat est stocké dans des champs dédiés, distincts des origines.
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
const DETECTION_TTL = 30 * 24 * 60 * 60; // 30 jours : une seule détection par compte
const LOCK_TTL = 10 * 60; // verrou anti-concurrence

const cacheKey = (ip: string) => `geo:ip:${createHash('sha256').update(ip).digest('hex')}`;
const detectionKey = (userId: string) => `geo:detected:${userId}`;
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
 * Pré-remplit la résidence estimée une seule fois, sans écraser une résidence
 * déjà corrigée par la personne. Ne touche jamais aux origines (`roots`).
 */
export async function detectLocationForUser(userId: string, ip?: string): Promise<void> {
  if (!ip || ip === 'unknown' || !isPublicIp(ip)) return;

  const { redis } = await import('../../infrastructure/redis');
  const lock = await redis.set(lockKey(userId), '1', 'EX', LOCK_TTL, 'NX');
  if (!lock) return;

  try {
    if (await redis.get(detectionKey(userId))) return;

    const [user] = await db
      .select({
        residenceCountry: schema.users.residenceCountry,
        residenceCity: schema.users.residenceCity,
        location: schema.users.location,
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    if (!user || user.residenceCountry || user.residenceCity || user.location) return;

    const geo = await lookupGeoByIp(ip);
    if (!geo?.country) return; // échec honnête : pas de ville inventée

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

    await redis.set(detectionKey(userId), '1', 'EX', DETECTION_TTL);
  } catch {
    // best-effort uniquement : aucun impact sur l'authentification
  } finally {
    await redis.del(lockKey(userId));
  }
}
