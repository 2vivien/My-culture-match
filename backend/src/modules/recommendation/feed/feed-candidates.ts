import { DEFAULT_FEED_CONFIG, FEED_SOURCES, type FeedConfig, type FeedSource } from '../config/feed.config';

export interface CandidateRef { id: string; originalPostId?: string | null }

/** Fusionne les sources par priorité, plafonne chacune, dédup par postId ET originalPostId. */
export function mergeCandidates(sources: Partial<Record<FeedSource, readonly CandidateRef[]>>, cfg: FeedConfig = DEFAULT_FEED_CONFIG): string[] {
  const seen = new Set<string>(); const out: string[] = [];
  for (const source of FEED_SOURCES) {
    let taken = 0;
    for (const ref of sources[source] ?? []) {
      if (taken >= cfg.caps[source] || out.length >= cfg.total) break;
      const key = ref.originalPostId ?? ref.id;
      if (seen.has(key)) continue;
      seen.add(key); out.push(ref.id); taken++;
    }
  }
  return out;
}
