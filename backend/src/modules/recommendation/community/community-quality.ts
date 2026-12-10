import type { CommunityConfig } from '../config/community.config';
import { bayes, clamp01, logcap } from './normalize';
import type { QualityRaw, QualityRow } from './community.types';

/** Qualité neutre quand l'agrégat nocturne n'existe pas encore (nouvelle tribu). */
export function neutralQuality(tribeId: string, memberCount: number): QualityRow {
  const n = new Date();
  const base: QualityRaw = { actifs: 0, memberCount, posts30d: 0, postsPerActive: 0, reports30dWeighted: 0, reportsPer100: 0, retained90: 0.5, hhiAuthors: 0.5, meaningfulComments: 0.5, rulesCount: 0, modsCount: 0, resolved90: 1, ageDays: 0 };
  return { ...base, tribeId, computedAt: n, windowStart: n, languesActives: [], cultureCodes: [],
    qSaine: 0.5, qReport: 0.5, qRetention: 0.5, qDiversity: 0.5, qDiscussion: 0.5, qModeration: 0.5,
    qSeniority: 0.5, qActiveRate: 0.5, qRaw: 0.5, quality: 0.5 };
}

export interface QualityResult {
  qSaine: number; qReport: number; qRetention: number; qDiversity: number; qDiscussion: number;
  qModeration: number; qSeniority: number; qActiveRate: number; qRaw: number; quality: number;
}

/** Q = Σ wq·q_i puis bayes(q_raw, min(actifs,30)) — aucun volume brut, q6/q7 n'utilisent pas actifs. */
export function qualitySignals(r: QualityRaw, cfg: CommunityConfig): QualityResult {
  const n = Math.max(0, r.actifs);
  const qSaine = logcap(r.postsPerActive, cfg.postLogCap);
  const qReport = Math.exp(-Math.max(0, r.reportsPer100) / cfg.reportTau);
  const qRetention = bayes(r.retained90, Math.min(n, 40), 0.5, cfg.kShrink);
  const qDiversity = n < 2 ? 0.5 : clamp01(1 - r.hhiAuthors);
  const qDiscussion = bayes(r.meaningfulComments, Math.min(n, 30), 0.5, cfg.kShrink);
  const qModeration = clamp01(0.4 * (r.rulesCount >= 3 ? 1 : 0) + 0.3 * (r.modsCount >= 1 ? 1 : 0) + 0.3 * r.resolved90);
  const qSeniority = 1 - Math.exp(-Math.max(0, r.ageDays) / 30);
  const activeRate = n / Math.min(Math.max(r.memberCount, 1), cfg.activeDenomCap);
  const qActiveRate = bayes(activeRate, Math.min(n, 30), 0.5, cfg.kShrink);
  const w = cfg.wq;
  const qRaw = clamp01(
    w.saine * qSaine + w.report * qReport + w.retention * qRetention + w.diversity * qDiversity +
    w.discussion * qDiscussion + w.moderation * qModeration + w.seniority * qSeniority + w.activeRate * qActiveRate,
  );
  return { qSaine, qReport, qRetention, qDiversity, qDiscussion, qModeration, qSeniority, qActiveRate, qRaw, quality: bayes(qRaw, Math.min(n, 30), 0.5, cfg.kShrink) };
}
