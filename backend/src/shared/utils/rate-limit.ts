import { redis } from '../../infrastructure/redis';

/** INCR + EXPIRE atomiques : un crash entre les deux ne peut plus laisser une clé sans TTL. */
const WINDOW_LUA = `
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return { n, redis.call('TTL', KEYS[1]) }
`;

/** Parse la réponse Lua (table [compteur, ttl]) sans jamais faire confiance à sa forme. */
export function parseRateLimitResult(raw: unknown): { count: number; ttl: number } {
  const values = Array.isArray(raw) ? raw : [];
  const count = Number(values[0] ?? 0); const ttl = Number(values[1] ?? 0);
  return { count: Number.isFinite(count) ? count : 0, ttl: Number.isFinite(ttl) ? ttl : 0 };
}

export async function rateLimitHit(
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const key = `rl:${bucket}`;
  const { count, ttl } = parseRateLimitResult(await redis.eval(WINDOW_LUA, 1, key, String(windowSeconds)));
  if (count <= limit) return { allowed: true, retryAfterSeconds: 0 };
  return { allowed: false, retryAfterSeconds: Math.max(1, ttl) };
}

/** Réinitialise un bucket (utile en test). */
export async function resetRateLimit(bucket: string): Promise<void> {
  await redis.del(`rl:${bucket}`);
}
