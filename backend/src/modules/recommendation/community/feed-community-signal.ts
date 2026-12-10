import type { CommunityConfig } from '../config/community.config';
import { clamp01, saturation } from './normalize';

/** C_post = .55·C_tribe + .25·Q_tribe + .20·sat(amis,.7) ; absent = 0,5. */
export function communityPostScore(cTribe: number | undefined, quality: number | undefined, shared: number | undefined, hasFollows: boolean, cfg: CommunityConfig): number {
  if (cTribe === undefined && quality === undefined) return 0.5;
  const social = hasFollows && shared !== undefined ? saturation(shared, cfg.kFriend) : 0.5;
  return clamp01(0.55 * (cTribe ?? 0.5) + 0.25 * (quality ?? 0.5) + 0.2 * social);
}

/** scoreFeed' = clamp(scoreFeed + w·(2·C_post − 1)) ; enabled=false = legacy exact. */
export function applyCommunitySignal(legacy: number, cPost: number, cfg: CommunityConfig, enabled: boolean): number {
  if (!enabled) return legacy;
  return clamp01(legacy + cfg.wCommunityFeed * (2 * clamp01(cPost) - 1));
}

export interface QuotaPage<T> { items: T[]; consumed: number }

/** Quota de format : ≤ ceil(.4·k) par type, puis relaxation en dernier pour remplir la page. */
export function applyFormatQuota<T extends { type: string }>(sorted: readonly T[], k: number, cfg: CommunityConfig): QuotaPage<T> {
  const limit = Math.ceil(cfg.formatQuotaRatio * k);
  const window = sorted.slice(0, k);
  const out: T[] = []; const deferred: T[] = []; const counts = new Map<string, number>();
  for (const item of window) {
    const t = String(item.type); const n = counts.get(t) ?? 0;
    if (n >= limit) { deferred.push(item); continue; }
    out.push(item); counts.set(t, n + 1);
  }
  return { items: [...out, ...deferred], consumed: window.length };
}
