import type { CodeCount } from '../../../infrastructure/database/schema';

export type { CodeCount };

export interface TribeFeatures {
  id: string; name: string; tag: string | null; topic: string | null; desc: string | null;
  createdAt: string; memberCount: number; cultures: string[]; langs: string[]; ownerId: string; joined: boolean;
}

export interface ViewerFeatures {
  id: string; values: string[]; languages: string[]; country: string | null; region: string | null;
  diaspora: string | null; joinedTopics: Array<{ token: string; ageDays: number }>; hasFollows: boolean;
  locationConsent: boolean;
}

export interface QualityRaw {
  actifs: number; memberCount: number; posts30d: number; postsPerActive: number;
  reports30dWeighted: number; reportsPer100: number;
  retained90: number; hhiAuthors: number; meaningfulComments: number; rulesCount: number;
  modsCount: number; resolved90: number; ageDays: number;
}

export interface QualityRow extends QualityRaw {
  tribeId: string; computedAt: Date; windowStart: Date;
  languesActives: CodeCount[]; cultureCodes: CodeCount[];
  qSaine: number; qReport: number; qRetention: number; qDiversity: number; qDiscussion: number;
  qModeration: number; qSeniority: number; qActiveRate: number; qRaw: number; quality: number; lastPostAgeDays?: number;
}

export interface CommunityComponents {
  interest: number; culture: number; language: number; friend: number;
  activity: number; distance: number; quality: number; novelty: number;
}

export interface CommunityContext {
  seenCount: number; negativeFeedback: number; sharedFriends: number;
  eventsSameBucket: number; eventsTotal: number; daysSinceLastPost: number;
  unexpectedness: number; isExploration: boolean;
}

export interface CommunityInput {
  tribe: TribeFeatures; quality: QualityRow; viewer: ViewerFeatures; ctx: CommunityContext;
}

export interface RankCandidate extends CommunityInput {
  score: number; components: CommunityComponents; reason: string | null; exploration: boolean; horsBulle: boolean;
}
