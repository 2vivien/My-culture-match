import type { CommunityConfig } from '../config/community.config';
import { bayes, clamp01, logcap } from './normalize';
import type { QualityRaw } from './community.types';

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
