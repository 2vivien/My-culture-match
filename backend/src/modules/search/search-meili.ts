import { meilisearch } from '../../infrastructure/meilisearch';
import { POSTS_INDEX } from './search.queue';

/** Meilisearch est une source de CANDIDATS ; la visibilité reste filtrée côté SQL/service. */
export async function meiliPostIds(q: string, limit: number): Promise<string[] | null> {
  try {
    const res = await meilisearch.index(POSTS_INDEX).search(q, { limit, attributesToRetrieve: ['id'] });
    const ids = res.hits.map((h) => String(h.id ?? '')).filter(Boolean);
    return ids.length > 0 ? ids : null;
  } catch {
    return null; // fallback déterministe ILIKE
  }
}
