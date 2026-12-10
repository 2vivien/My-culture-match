/**
 * Configuration centrale du ranking communauté. Toutes les valeurs sont injectées :
 * aucune fonction pure ne lit l'environnement. Voir ADR-007.
 */
type CKey = 'interest' | 'culture' | 'language' | 'friend' | 'activity' | 'distance' | 'quality' | 'novelty';
type QKey = 'saine' | 'report' | 'retention' | 'diversity' | 'discussion' | 'moderation' | 'seniority' | 'activeRate';

export interface CommunityConfig {
  readonly w: Record<CKey, number>;
  readonly wq: Record<QKey, number>;
  readonly pSeen: number;
  readonly pNeg: number;
  readonly kShrink: number;
  readonly kFriend: number;
  readonly sizeCap: number;
  readonly reportTau: number;
  readonly reportHard: number;
  readonly activeDenomCap: number;
  readonly postLogCap: number;
  readonly halfLife: { readonly interests: number; readonly tags: number; readonly activity: number; readonly seen: number };
  readonly mmrLambda: number;
  readonly quota: { readonly topic: number; readonly culture: number; readonly owner: number; readonly joined: number };
  readonly explorationSlots: number;
  readonly serendipityMin: number;
  readonly wSerendipity: number;
  readonly wCommunityFeed: number;
  readonly diversityFloor: number;
  readonly feedCandidates: number;
  readonly feedPageLimit: number;
  readonly formatQuotaRatio: number;
  readonly ttl: { readonly explore: number; readonly feed: number; readonly seen: number };
  readonly countries: readonly string[];
  readonly cultureVocab: Readonly<Record<string, readonly string[]>>;
  readonly langTop: number;
  readonly langMinRatio: number;
  readonly cultureTop: number;
  readonly cultureMinRatio: number;
  readonly maxReasons: number;
  readonly eventLimit: number;
  readonly flags: { readonly exploreV2: boolean; readonly communitySignal: boolean };
}

export const DEFAULT_COMMUNITY_CONFIG: CommunityConfig = {
  w: { interest: 0.2, culture: 0.12, language: 0.1, friend: 0.14, activity: 0.1, distance: 0.04, quality: 0.22, novelty: 0.08 },
  wq: { saine: 0.18, report: 0.15, retention: 0.15, diversity: 0.12, discussion: 0.12, moderation: 0.12, seniority: 0.08, activeRate: 0.08 },
  pSeen: 0.35,
  pNeg: 0.5,
  kShrink: 10,
  kFriend: 0.7,
  sizeCap: 2000,
  reportTau: 5,
  reportHard: 10,
  activeDenomCap: 200,
  postLogCap: 12,
  halfLife: { interests: 30, tags: 14, activity: 14, seen: 30 },
  mmrLambda: 0.75,
  quota: { topic: 3, culture: 2, owner: 1, joined: 2 },
  explorationSlots: 2,
  serendipityMin: 0.15,
  wSerendipity: 0.08,
  wCommunityFeed: 0.1,
  diversityFloor: 0.3,
  feedCandidates: 100,
  feedPageLimit: 30,
  formatQuotaRatio: 0.4,
  ttl: { explore: 15, feed: 15, seen: 30 * 24 * 60 },
  countries: ['SN', 'BJ', 'TG', 'NG', 'CI', 'BF', 'ML', 'CM', 'FR'],
  cultureVocab: {
    SN: ['senegal', 'senegalaise', 'senegalais'],
    BJ: ['benin', 'beninoise', 'beninois'],
    TG: ['togo', 'togolaise', 'togolais'],
    NG: ['nigeria', 'nigeriane', 'nigerian'],
    CI: ['cote-divoire', 'ivoirienne', 'ivoirien'],
    BF: ['burkina-faso', 'burkinabe'],
    ML: ['mali', 'malienne', 'malien'],
    CM: ['cameroun', 'camerounaise', 'camerounais'],
    FR: ['france', 'francaise', 'francais'],
  },
  langTop: 3,
  langMinRatio: 0.1,
  cultureTop: 2,
  cultureMinRatio: 0.2,
  maxReasons: 2,
  eventLimit: 5,
  flags: { exploreV2: false, communitySignal: false },
};
