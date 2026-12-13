import { and, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm';
import { readablePostCondition } from '../tribes/tribes.access';
import { db, schema } from '../../infrastructure/database';
import { redis } from '../../infrastructure/redis';
import { AppError } from '../../shared/utils/AppError';
import { blockedCounterparts } from '../../shared/utils/blocks';
import { discoverableFieldsFor } from '../consent/consent.service';
import { meiliPostIds } from './search-meili';
import { orderByRelevance } from './search-relevance';

const RATE_LIMIT = 30; // requêtes / min / user
const rlKey = (userId: string) => `rl:search:${userId}`;

export interface SearchUserDto {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  country: string | null;
}

export interface SearchPostDto {
  id: string;
  title: string | null;
  authorName: string;
  type: string;
  tags: string[];
  createdAt: string;
}

export interface SearchTribeDto {
  id: string;
  name: string;
  tag: string | null;
  description: string | null;
  avatar: string | null;
  memberCount: number;
}

export interface SearchResults {
  users: SearchUserDto[];
  posts: SearchPostDto[];
  tribes: SearchTribeDto[];
}

/** Échappe les jokers % et _ pour un LIKE/ILIKE littéral. */
function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (m) => `\\${m}`);
}

// Mots vides ignorés : « Culture et traditions » doit trouver « Culture & Traditions ».
const STOP_WORDS = new Set(['et', 'de', 'des', 'du', 'la', 'le', 'les', 'un', 'une', 'au', 'aux', 'the', 'and', 'of', 'for']);

function searchPatterns(query: string): string[] {
  const terms = query.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((t) => t.length >= 2 && !STOP_WORDS.has(t)).slice(0, 8);
  return (terms.length > 0 ? terms : [query.toLowerCase()]).map((t) => `%${escapeLike(t)}%`);
}

/** Borne des candidats examinés par branche avant filtrage de visibilité et pagination. */
const SEARCH_CANDIDATE_CAP = 500;
/** Marge de sur-lecture pour absorber les auteurs masqués avant la page demandée. */
const SEARCH_FILTER_SLACK = 200;

/** GET /api/search — recherche multi-entités (rate limit 30/min). */
export async function search(
  userId: string | undefined,
  q: string,
  type: 'users' | 'posts' | 'tribes' | 'all',
  limit: number,
  offset: number,
): Promise<SearchResults> {
  const count = await redis.incr(rlKey(userId ?? 'guest'));
  if (count === 1) await redis.expire(rlKey(userId ?? 'guest'), 60);
  if (count > RATE_LIMIT) throw AppError.tooMany('Limite de recherche atteinte (30/min)', 'SEARCH_RATE_LIMITED');

  const blocked = userId ? await blockedIds(userId) : [];
  const patterns = searchPatterns(q);

  const results: SearchResults = { users: [], posts: [], tribes: [] };

  if (type === 'users' || type === 'all') {
    const users = await db
      .select({
        id: schema.users.id,
        name: schema.users.name,
        username: schema.users.username,
        avatar: schema.users.avatar,
        bio: schema.users.bio,
        country: schema.users.country,
      })
      .from(schema.users)
      .where(
        and(
          eq(schema.users.profileCompleted, true),
          ...(userId ? [ne(schema.users.id, userId)] : []),
          or(...patterns.flatMap((p) => [ilike(schema.users.name, p), ilike(schema.users.username, p)])),
        ),
      )
      .orderBy(schema.users.name)
      .limit(SEARCH_CANDIDATE_CAP);
    // Un résultat n'est rendu que si son profil est consultable par ce viewer
    // (accès batché), puis ses champs sont filtrés selon les permissions
    // (visiteur anonyme inclus). La pagination s'applique APRÈS le filtrage,
    // sinon les profils masqués faisaient perdre des résultats valides.
    const access = await discoverableFieldsFor(userId ?? '', users.map((u) => u.id));
    const visibleUsers: SearchUserDto[] = [];
    for (const u of users) {
      if (blocked.includes(u.id)) continue;
      const a = access.get(u.id);
      if (!a?.discoverable || !a.profile) continue;
      visibleUsers.push({
        id: u.id,
        name: u.name,
        username: u.username,
        avatar: a.photos ? u.avatar : null,
        bio: u.bio,
        country: a.country ? u.country : null,
      });
    }
    results.users = visibleUsers.slice(offset, offset + limit);
  }

  if (type === 'posts' || type === 'all') {
    const fetchLimit = Math.min(SEARCH_CANDIDATE_CAP, offset + limit + SEARCH_FILTER_SLACK);
    const meiliIds = type === 'posts' ? await meiliPostIds(q, fetchLimit) : null;
    const posts = await db
      .select({
        id: schema.posts.id,
        title: schema.posts.title,
        authorId: schema.posts.authorId,
        type: schema.posts.type,
        tags: schema.posts.tags,
        createdAt: schema.posts.createdAt,
      })
      .from(schema.posts)
      .where(
        and(
          eq(schema.posts.status, 'published'),
          readablePostCondition(userId ?? ''),
          meiliIds ? inArray(schema.posts.id, meiliIds) : or(...patterns.flatMap((p) => [ilike(schema.posts.title, p), ilike(schema.posts.body, p)])),
        ),
      )
      .orderBy(desc(schema.posts.createdAt))
      .limit(fetchLimit)
      .offset(0);

    const ranked = meiliIds ? orderByRelevance(posts, meiliIds) : posts;
    const postAccess = await discoverableFieldsFor(userId ?? '', [...new Set(ranked.map((p) => p.authorId))]);
    const visiblePosts = ranked
      .filter((post) => !blocked.includes(post.authorId))
      .filter((post) => { const a = postAccess.get(post.authorId); return !!a?.discoverable && a.profile; })
      .slice(offset, offset + limit);
    const authorIds = [...new Set(visiblePosts.map((p) => p.authorId))];
    const authors = authorIds.length > 0
      ? await db.select({ id: schema.users.id, name: schema.users.name }).from(schema.users).where(inArray(schema.users.id, authorIds))
      : [];
    const authorName = new Map(authors.map((a) => [a.id, a.name]));

    results.posts = visiblePosts
      .map((p) => ({
        id: p.id,
        title: p.title,
        authorName: authorName.get(p.authorId) ?? '',
        type: p.type,
        tags: p.tags ?? [],
        createdAt: p.createdAt.toISOString(),
      }));
  }

  if (type === 'tribes' || type === 'all') {
    const tribes = await db
      .select({
        id: schema.tribes.id,
        name: schema.tribes.name,
        tag: schema.tribes.tag,
        description: schema.tribes.desc,
        avatar: schema.tribes.avatar,
        memberCount: schema.tribes.memberCount,
      })
      .from(schema.tribes)
      .where(and(
        // Une tribu privée n'apparaît pas dans la recherche, sauf pour ses membres.
        sql`(${schema.tribes.visibility} = 'public' OR EXISTS (SELECT 1 FROM tribe_members m WHERE m.tribe_id = ${schema.tribes.id} AND m.user_id = ${userId ?? ''}))`,
        or(...patterns.flatMap((p) => [ilike(schema.tribes.name, p), ilike(schema.tribes.tag, p), ilike(schema.tribes.desc, p)])),
      ))
      .orderBy(desc(schema.tribes.memberCount))
      .limit(limit)
      .offset(offset);
    results.tribes = tribes;
  }

  return results;
}

async function blockedIds(userId: string): Promise<string[]> { return [...await blockedCounterparts(userId)]; }
