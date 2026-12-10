import type { CommunityConfig } from '../config/community.config';
import type { RankCandidate } from './community.types';
import { compareRanked } from './community-score';
import { clamp01, jaccard } from './normalize';

/** sim = 0,5·topic + 0,3·cultures∩ + 0,2·J(langues). */
export function tribeSimilarity(a: Pick<RankCandidate, 'tribe'>, b: Pick<RankCandidate, 'tribe'>): number {
  const topic = a.tribe.topic === b.tribe.topic ? 0.5 : 0;
  const culture = a.tribe.cultures.some((c) => b.tribe.cultures.includes(c)) ? 0.3 : 0;
  return clamp01(topic + culture + 0.2 * jaccard(a.tribe.langs, b.tribe.langs));
}

type Relax = 'none' | 'owner' | 'culture' | 'topic' | 'all';

/** MMR λ·C − (1−λ)·maxSim ; quotas ; relaxation owner→culture→topic→aucune ; jamais Q/sécurité. */
export function selectDiverse(items: RankCandidate[], k: number, cfg: CommunityConfig): RankCandidate[] {
  const pool = [...items].sort((a, b) => compareRanked(a, b, cfg));
  const selected: RankCandidate[] = [];
  const take = (relax: Relax): boolean => {
    const ct = new Map<string, number>(); const cc = new Map<string, number>(); const co = new Map<string, number>();
    let joined = 0;
    for (const s of selected) {
      ct.set(s.tribe.topic ?? '', (ct.get(s.tribe.topic ?? '') ?? 0) + 1);
      for (const c of s.tribe.cultures) cc.set(c, (cc.get(c) ?? 0) + 1);
      co.set(s.tribe.ownerId, (co.get(s.tribe.ownerId) ?? 0) + 1);
      if (s.tribe.joined) joined++;
    }
    let best: RankCandidate | null = null; let bestVal = -Infinity; let at = -1;
    for (let i = 0; i < pool.length; i++) {
      const it = pool[i]!;
      // Dernière étape : aucun quota (y compris joined), sélection pure par score.
      if (relax !== 'all') {
        if (relax !== 'owner' && (co.get(it.tribe.ownerId) ?? 0) >= cfg.quota.owner) continue;
        if (relax !== 'culture' && it.tribe.cultures.some((c) => (cc.get(c) ?? 0) >= cfg.quota.culture)) continue;
        if (relax !== 'topic' && (ct.get(it.tribe.topic ?? '') ?? 0) >= cfg.quota.topic) continue;
        if (it.tribe.joined && joined >= cfg.quota.joined) continue;
      }
      const sim = relax === 'all' ? 0 : selected.reduce((m, s) => Math.max(m, tribeSimilarity(it, s)), 0);
      const val = cfg.mmrLambda * it.score - (1 - cfg.mmrLambda) * sim;
      if (val > bestVal || (val === bestVal && best && compareRanked(it, best, cfg) < 0)) { best = it; bestVal = val; at = i; }
    }
    if (!best) return false;
    selected.push(best); pool.splice(at, 1); return true;
  };
  const order: Relax[] = ['none', 'owner', 'culture', 'topic', 'all'];
  while (selected.length < k && pool.length) {
    let ok = false;
    for (const r of order) if (take(r)) { ok = true; break; }
    if (!ok) break;
  }
  ensure(selected, pool, (it) => it.exploration, cfg.explorationSlots, cfg);
  ensure(selected, pool, (it) => it.horsBulle, 1, cfg);
  const used = new Set(selected.map((s) => s.tribe.topic));
  if (used.size < Math.ceil(cfg.diversityFloor * selected.length)) {
    const cand = pool.find((it) => !used.has(it.tribe.topic));
    const dup = selected.findIndex((s) => selected.filter((x) => x.tribe.topic === s.tribe.topic).length > 1);
    if (cand && dup >= 0) selected.splice(dup, 1, cand);
  }
  return selected.sort((a, b) => compareRanked(a, b, cfg));
}

/** Remplit tous les slots demandés, en remplaçant d'abord les candidats non conformes (taille de page stable). */
function ensure(selected: RankCandidate[], pool: RankCandidate[], match: (it: RankCandidate) => boolean, min: number, cfg: CommunityConfig): void {
  let have = selected.filter(match).length;
  if (have >= min) return;
  let from = 0;
  while (have < min) {
    const at = pool.findIndex(match);
    if (at < 0) break;
    const replacement = pool.splice(at, 1)[0]!;
    const idx = selected.findIndex((s, i) => i >= from && !match(s));
    if (idx >= 0) { selected.splice(idx, 1, replacement); from = idx + 1; }
    else { selected.push(replacement); from = selected.length; }
    have++;
  }
  selected.sort((a, b) => compareRanked(a, b, cfg));
}
