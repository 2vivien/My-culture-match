import type { AgentAudioMeta } from '@/src/hooks/useAgentConversation';
import type { LoveMatch, LoveRequestUser, LoveSearchQuota, LoveSearchResponse, LoveSearchResult } from '@/src/types/love';
import { api } from './api';
import { resolveCountryFlag } from '@/src/components/ui/ProfileAvatar';
import { fallbackAvatar } from '@/src/lib/media';
import type { UserProfile } from '@/src/lib/compatibility/types';

type LoveRequestPayload = { userId: string; name: string; avatar: string | null; avatarSeed?: string | null; glow?: string | null; bio: string | null; country: string | null; age: number | null; matchScore: number; receivedAt?: string; sentAt?: string; sharedValues?: string[]; sharedLanguages?: string[]; sharedOrigin?: LoveRequestUser['sharedOrigin']; distanceKm?: number; breakdown?: LoveRequestUser['breakdown'] };

function mapLoveRequest(r: LoveRequestPayload): LoveRequestUser {
  return {
    id: `${LOVE_REQUEST_PREFIX}${r.userId}`,
    name: r.name,
    avatar: r.avatar || fallbackAvatar(r.name) || '',
    avatarSeed: r.avatarSeed ?? null,
    glow: (r.glow as LoveRequestUser['glow']) ?? 'none',
    receivedAt: r.receivedAt,
    sentAt: r.sentAt,
    matchScore: r.matchScore,
    country: r.country ?? '',
    countryFlag: resolveCountryFlag(r.country ?? '') ?? '🌍',
    countryCode: (r.country ?? '').slice(0, 2).toUpperCase(),
    interests: r.bio ? [r.bio] : [],
    age: r.age ?? undefined,
    sharedValues: r.sharedValues ?? undefined,
    sharedLanguages: r.sharedLanguages ?? undefined,
    sharedOrigin: r.sharedOrigin ?? undefined,
    distanceKm: r.distanceKm ?? undefined,
    breakdown: r.breakdown ?? undefined,
  };
}

export const LOVE_REQUEST_PREFIX = 'love:';

type LoveRawResult = Partial<{
  id: string; name: string; age: number; gender: LoveMatch['gender']; country: string;
  avatar: string | null; matchScore: number; online: boolean; connected: boolean;
  sharedValues: string[]; bio: string; languages: string[]; sharedLanguages: string[]; sharedOrigin: LoveMatch['sharedOrigin']; rank: number;
  reasons: string[]; breakdown: LoveSearchResult['breakdown']; distanceKm: number;
}>;

function mapResult(c: LoveRawResult): LoveSearchResult {
  const country = c.country ?? '';
  return { id: c.id ?? '', name: c.name ?? 'Profil', age: c.age ?? 0, gender: c.gender ?? 'female', country, flag: resolveCountryFlag(country) ?? '🌍', avatar: c.avatar || fallbackAvatar(c.name ?? '') || '', matchScore: c.matchScore ?? 0, online: Boolean(c.online ?? c.connected), interest: (c.sharedValues ?? []).join(', '), about: c.bio ?? '', tribes: c.sharedValues ?? [], languages: c.languages ?? [], sharedLanguages: c.sharedLanguages ?? undefined, sharedOrigin: c.sharedOrigin ?? undefined, rank: c.rank ?? 0, reasons: c.reasons ?? [], breakdown: c.breakdown ?? { values: 0, goals: 0, language: 0, culture: 0, interests: 0 }, distanceKm: c.distanceKm ?? undefined };
}

/** Proposition enregistrée côté serveur (snapshot) ; seule une action explicite de l'utilisateur l'exécute (#345, #346). */
export type LoveCandidateAction = 'accept' | 'pass' | 'defer';
export type LoveActionResult = { action: LoveCandidateAction; snapshotId: string; candidateId: string; state: 'request_sent' | 'matched' | 'passed' | 'deferred' | 'already_decided'; matched: boolean; conversationId?: string; replayed: boolean };
export type LoveImpressionEvent = { candidateId: string; event: 'ui_rendered' | 'seen' | 'profile_open'; rank?: number; clientTs?: string };
export type LoveImpressionsResult = { accepted: number; duplicates: number; rejected: { candidateId: string; event: LoveImpressionEvent['event']; reason: 'not_in_snapshot' | 'rank_mismatch' }[] };
export type LoveSearchConfirmation = { snapshotId: string; criteriaHash: string; expiresAt: string };
/** Un tour de conversation ne renvoie jamais de profils : au mieux une proposition de recherche. */
export type LoveConversationResponse = { conversationId?: string; reply: string; phase: 'clarifying' | 'proposal'; criteria: Record<string, unknown>; missing: string[]; remainingSearches: number; confirmation?: LoveSearchConfirmation };
/** Réponse du moteur après confirmation : liste et ordre exacts, éventuellement vide. */
export type LoveSearchOutcome = { kind: 'results' | 'empty'; snapshotId: string; reply: string; criteria: Record<string, unknown>; results: LoveSearchResult[]; remainingSearches: number; followUp?: string; engine: { algorithmVersion: string; policyVersion: string } };

/** Réponses au questionnaire de première utilisation (vocabulaires définis côté serveur). */
export interface LoveProfileAnswers {
  goals: string[];
  relationship: string;
  values: string[];
  valuesHard?: string[];
  valuesSoft?: string[];
  lifestyle: string[];
  lifestyleShared?: string[];
  lifestylePersonal?: string[];
  communication?: string;
  conflictStyle?: string;
  astrology?: { enabled: boolean; birthTime?: string; birthLatitude?: number; birthLongitude?: number; birthPlaceLabel?: string };
  distance: string;
  understood?: string;
}

/** Suggestions de pré-remplissage issues du profil général : à confirmer dans le questionnaire. */
export interface LoveProfileSuggestions { goals?: string[]; relationship?: string; values?: string[]; distance?: string }

export type LoveProfileResponse = { completed: boolean; answers: LoveProfileAnswers | null; suggestions?: LoveProfileSuggestions; ignoredCategories?: string[]; notice?: string };

export const loveService = {
  /** Questionnaire Love : `completed` est faux tant que la personne n'a pas répondu. */
  async getProfile(): Promise<LoveProfileResponse> { return api.get('/api/love/profile'); },
  async saveProfile(answers: LoveProfileAnswers): Promise<LoveProfileResponse> { return api.put('/api/love/profile', answers); },
  /** Requêtes Love reçues : l'autre personne doit accepter avant toute conversation. */
  async getRequests(): Promise<LoveRequestUser[]> {
    const data = await api.get<{ requests: LoveRequestPayload[] }>('/api/love/requests');
    return (data.requests ?? []).map(mapLoveRequest);
  },
  /** Demandes Love envoyées encore en attente : annulables par l'expéditeur. */
  async getOutgoingRequests(): Promise<LoveRequestUser[]> {
    const data = await api.get<{ requests: LoveRequestPayload[] }>('/api/love/requests/outgoing');
    return (data.requests ?? []).map(mapLoveRequest);
  },
  async acceptRequest(prefixedId: string): Promise<{ matched: boolean; conversationId?: string }> { return api.post(`/api/love/requests/${prefixedId.slice(LOVE_REQUEST_PREFIX.length)}/accept`); },
  async declineRequest(prefixedId: string): Promise<{ matched: false }> { return api.post(`/api/love/requests/${prefixedId.slice(LOVE_REQUEST_PREFIX.length)}/decline`); },
  async cancelRequest(prefixedId: string): Promise<{ cancelled: true }> { return api.post(`/api/love/requests/outgoing/${prefixedId.slice(LOVE_REQUEST_PREFIX.length)}/cancel`); },
  async search(query: string): Promise<LoveSearchResponse> { const data = await api.post<LoveSearchResponse>('/api/love/search', { query }); return { ...data, results: (data.results ?? []).map(mapResult) }; },
  /** #346 : un seul message par tour ; l'historique est relu par le serveur. */
  async conversation(input: { conversationId?: string; clientMessageId: string; message: string; channel?: 'text' | 'audio_transcript'; audio?: AgentAudioMeta }): Promise<LoveConversationResponse> { return api.post<LoveConversationResponse>('/api/love/conversation', input); },
  /** Lance le moteur Love sur action explicite de l'utilisateur ; les critères viennent du snapshot serveur. */
  async confirmSearch(snapshotId: string): Promise<LoveSearchOutcome> {
    const data = await api.post<LoveSearchOutcome & { results: LoveRawResult[] }>('/api/love/searches', { snapshotId });
    return { ...data, results: (data.results ?? []).map(mapResult) };
  },
  async getSearchQuota(): Promise<LoveSearchQuota> { return api.get<LoveSearchQuota>('/api/love/search/quota'); },
  /**
   * #347 : action sur une personne proposée, rattachée à la sélection qui l'a montrée.
   * `idempotencyKey` est créée une fois par intention et réutilisée à chaque nouvel essai.
   */
  /** #350-b — Rendu, vue et ouverture de fiche d'une sélection, par lot ; le serveur relit le rang dans le snapshot. */
  async reportImpressions(snapshotId: string, events: LoveImpressionEvent[]): Promise<LoveImpressionsResult> {
    return api.post<LoveImpressionsResult>(`/api/love/snapshots/${encodeURIComponent(snapshotId)}/impressions`, { events });
  },
  async actOnCandidate(snapshotId: string, input: { candidateId: string; action: LoveCandidateAction; idempotencyKey: string }): Promise<LoveActionResult> {
    return api.post<LoveActionResult>(`/api/love/snapshots/${encodeURIComponent(snapshotId)}/actions`, input);
  },
  async expressInterest(candidateId: string): Promise<{ matched: boolean; conversationId?: string }> { return api.post<{ matched: boolean; conversationId?: string }>('/api/love/swipe', { userId: candidateId, action: 'like' }); },
  async passCandidate(candidateId: string): Promise<{ matched: boolean; conversationId?: string }> { return api.post<{ matched: boolean; conversationId?: string }>('/api/love/swipe', { userId: candidateId, action: 'pass' }); },
  async fetchActiveMatches(): Promise<LoveMatch[]> { const list = await api.get<Array<Record<string, unknown>>>('/api/love/active'); return (list ?? []).map((c) => ({ id: c.id as string, conversationId: (c.conversationId as string) ?? undefined, name: c.name as string, age: (c.age as number) ?? 0, gender: (c.gender as LoveMatch['gender']) ?? 'female', country: (c.country as string) ?? '', flag: resolveCountryFlag((c.country as string) ?? '') ?? '🌍', avatar: (c.avatar as string) || fallbackAvatar(c.name as string) || '', matchScore: (c.matchScore as number) ?? 0, online: false, connected: Boolean(c.connected), interest: '', about: (c.bio as string) ?? '', tribes: [], languages: [] })); },
  async fetchLoveMatches(_userProfile: UserProfile): Promise<LoveMatch[]> { const data = await api.get<{ candidates?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>('/api/love/matches'); const list = Array.isArray(data) ? data : (data?.candidates ?? []); return list.map((c) => ({ id: c.id as string, name: c.name as string, age: (c.age as number) ?? 0, gender: (c.gender as LoveMatch['gender']) ?? 'female', country: (c.country as string) ?? '', flag: resolveCountryFlag((c.country as string) ?? '') ?? '🌍', avatar: (c.avatar as string) || fallbackAvatar(c.name as string) || '', matchScore: (c.matchScore as number) ?? 0, online: Boolean((c as { connected?: boolean }).connected), interest: ((c.sharedValues as string[]) ?? []).join(', '), about: (c.bio as string) ?? '', tribes: (c.sharedValues as string[]) ?? [], languages: [] })); },
};
