import { redis } from '../../../infrastructure/redis';
import type { CommunityConfig } from '../config/community.config';

const seenKey = (userId: string, tribeId: string) => `explore:seen:${userId}:${tribeId}`;
const visitorKey = (tribeId: string) => `tribe:visitors:${tribeId}`;

/** Visiteurs lus en un seul MGET (plus de boucle séquentielle Redis). */
export async function visitorCounts(tribeIds: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (tribeIds.length === 0) return out;
  const values = await redis.mget(...tribeIds.map(visitorKey));
  tribeIds.forEach((id, i) => out.set(id, Number(values[i] ?? 0) || 0));
  return out;
}

/** Impressions par tribu, lues en un seul MGET. */
export async function seenCounts(userId: string, tribeIds: readonly string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (tribeIds.length === 0) return out;
  const values = await redis.mget(...tribeIds.map((id) => seenKey(userId, id)));
  tribeIds.forEach((id, i) => out.set(id, Number(values[i] ?? 0) || 0));
  return out;
}

/** Enregistre les impressions affichées (pipeline, TTL 30 j) après la réponse. */
export async function markSeen(userId: string, tribeIds: readonly string[], cfg: CommunityConfig): Promise<void> {
  if (tribeIds.length === 0) return;
  const tx = redis.multi();
  for (const id of tribeIds) { tx.incr(seenKey(userId, id)); tx.expire(seenKey(userId, id), cfg.ttl.seen * 60); }
  await tx.exec();
}
