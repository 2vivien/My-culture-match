import { sql } from 'drizzle-orm';
import { redis } from '../../infrastructure/redis';
import { db, schema } from '../../infrastructure/database';
import { eq } from 'drizzle-orm';

export type CounterName = 'likes' | 'comments' | 'views' | 'saves' | 'shares';

const deltaKey = (postId: string, counter: CounterName) => `post:${postId}:d:${counter}`;
export const dirtySetKey = 'counters:dirty';

const ALL_COUNTERS: CounterName[] = ['likes', 'comments', 'views', 'saves', 'shares'];

/** Incrémente un compteur en temps réel (Redis) et marque le post à flusher. */
export async function incrementCounter(postId: string, counter: CounterName): Promise<number> {
  const value = await redis.incr(deltaKey(postId, counter));
  await redis.zadd(dirtySetKey, Date.now(), postId);
  return value;
}

/** Décrémente (unlike / unsave). */
export async function decrementCounter(postId: string, counter: CounterName): Promise<number> {
  const value = await redis.decr(deltaKey(postId, counter));
  await redis.zadd(dirtySetKey, Date.now(), postId);
  return value;
}

/** Deltas en attente de flush pour un post. */
export async function getCounterDeltas(postId: string): Promise<Record<CounterName, number>> {
  const values = await redis.mget(ALL_COUNTERS.map((c) => deltaKey(postId, c)));
  return Object.fromEntries(ALL_COUNTERS.map((c, i) => [c, Number(values[i] ?? 0)])) as Record<CounterName, number>;
}

/** Deltas de plusieurs posts en UN seul aller-retour Redis (hydratation du feed). */
export async function getCounterDeltasBatch(postIds: string[]): Promise<Map<string, Record<CounterName, number>>> {
  const result = new Map<string, Record<CounterName, number>>();
  const unique = [...new Set(postIds)];
  if (unique.length === 0) return result;
  const keys = unique.flatMap((id) => ALL_COUNTERS.map((c) => deltaKey(id, c)));
  const values = await redis.mget(keys);
  unique.forEach((id, i) => {
    result.set(id, Object.fromEntries(ALL_COUNTERS.map((c, j) => [c, Number(values[i * ALL_COUNTERS.length + j] ?? 0)])) as Record<CounterName, number>);
  });
  return result;
}

/** Retourne les postIds marqués comme sales (deltas non flusher). */
export async function getDirtyPostIds(limit = 1000): Promise<string[]> {
  return redis.zrange(dirtySetKey, 0, limit - 1);
}

/**
 * Script Lua de validation d'un flush (atomique côté Redis) :
 * soustrait de chaque delta EXACTEMENT le montant écrit en base (DECRBY), puis, seulement si tous les deltas
 * valent 0, supprime les clés et retire l'élément de l'ensemble « sale ».
 * Un incrément arrivé pendant l'UPDATE reste donc dans le delta et l'élément reste sale : rien n'est perdu.
 * KEYS[1] = ensemble sale, KEYS[2..n] = clés de delta ; ARGV[1] = membre, ARGV[2..n] = montants écrits.
 */
const COMMIT_FLUSH_LUA = `
local remaining = 0
for i = 2, #KEYS do
  local amount = tonumber(ARGV[i])
  if amount ~= 0 then redis.call('DECRBY', KEYS[i], amount) end
  remaining = remaining + math.abs(tonumber(redis.call('GET', KEYS[i]) or '0'))
end
if remaining == 0 then
  for i = 2, #KEYS do redis.call('DEL', KEYS[i]) end
  redis.call('ZREM', KEYS[1], ARGV[1])
  return 1
end
return 0
`;

/** Valide un flush : retire les montants écrits en base, nettoie si plus rien n'est en attente. */
async function commitFlush(dirtyKey: string, member: string, keys: string[], amounts: number[]): Promise<void> {
  await redis.eval(COMMIT_FLUSH_LUA, keys.length + 1, dirtyKey, ...keys, member, ...amounts.map(String));
}

/**
 * Flush batch : applique les deltas Redis en UN SEUL UPDATE par post.
 * Utilisé par le worker BullMQ `counters.flush` (toutes les 5 min).
 *
 * Ordre volontaire : base d'abord, puis retrait des montants écrits dans Redis (script atomique).
 * Lire puis supprimer les clés (ancienne version) perdait les incréments arrivés entre les deux.
 * Si le process s'arrête entre l'UPDATE et le retrait, le delta sera réappliqué au flush suivant
 * (surcomptage possible dans ce seul cas, jamais de perte).
 */
export async function flushCounters(postIds: string[]): Promise<number> {
  let flushed = 0;
  for (const postId of postIds) {
    const deltas = await getCounterDeltas(postId);
    const keys = ALL_COUNTERS.map((c) => deltaKey(postId, c));
    const amounts = ALL_COUNTERS.map((c) => deltas[c]);
    const hasDelta = amounts.some((v) => v !== 0);

    if (hasDelta) {
      const set: Partial<Record<CounterName, ReturnType<typeof sql>>> & { updatedAt: Date } = {
        updatedAt: new Date(),
      };
      for (const c of ALL_COUNTERS) {
        if (deltas[c] !== 0) {
          set[c] = sql`${schema.posts[c]} + ${deltas[c]}`;
        }
      }
      const updated = await db.update(schema.posts).set(set).where(eq(schema.posts.id, postId)).returning({ id: schema.posts.id });
      if (updated.length > 0) flushed++; // post supprimé entre-temps : écriture fictive, non comptée
    }

    // Sans delta, le script retire simplement le post de l'ensemble sale (sauf incrément entre-temps).
    await commitFlush(dirtySetKey, postId, keys, amounts);
  }
  return flushed;
}

const tribeVisitorsDeltaKey = (tribeId: string) => `tribe:${tribeId}:visitors`;
export const tribeVisitorsDirtyKey = 'tribes:visitors:dirty';

/** Flush des visiteurs de tribus (deltas Redis -> colonnes visitors). */
export async function flushTribeVisitors(): Promise<number> {
  const tribeIds = await redis.zrange(tribeVisitorsDirtyKey, 0, 999);
  if (tribeIds.length === 0) return 0;

  let flushed = 0;
  for (const tribeId of tribeIds) {
    const delta = Number((await redis.get(tribeVisitorsDeltaKey(tribeId))) ?? 0);
    if (delta !== 0) {
      const updated = await db
        .update(schema.tribes)
        .set({ visitors: sql`${schema.tribes.visitors} + ${delta}` })
        .where(eq(schema.tribes.id, tribeId))
        .returning({ id: schema.tribes.id });
      if (updated.length > 0) flushed++; // tribu supprimée : delta abandonné au commit, non compté
    }
    // Même validation atomique que pour les posts : aucune visite arrivée pendant l'UPDATE n'est perdue.
    await commitFlush(tribeVisitorsDirtyKey, tribeId, [tribeVisitorsDeltaKey(tribeId)], [delta]);
  }
  return flushed;
}
