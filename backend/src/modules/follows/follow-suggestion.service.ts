import { discoverableFieldsFor } from '../consent/consent.service';
import { TOP_N } from './follow-suggestion.constants';
import { toFollowSuggestionDto } from './follow-suggestion.dto';
import { hardReject, toSafeFeatures } from './follow-suggestion.eligibility';
import { relationFilterSets } from './follow-suggestion.filters';
import { mmrSelect } from './follow-suggestion.mmr';
import { retrieveSuggestions } from './follow-suggestion.retrieval';
import { scoreFollowSuggestion } from './follow-suggestion.scoring';
import { ABSENT, type FollowSuggestionDto, type ScoredCandidate } from './follow-suggestion.types';

/**
 * Pipeline complet : retrieval → filtres durs → features sûres → score → MMR → DTO.
 * Aucun cache ici : le cache est géré par follow-suggestion.cache.ts.
 */
export async function getRankedFollowSuggestions(viewerId: string): Promise<{ suggestions: FollowSuggestionDto[] }> {
  const { viewer, viewerBanned, candidates, tribes, meta } = await retrieveSuggestions(viewerId);
  if (candidates.length === 0) return { suggestions: [] };
  const ids = candidates.map((row) => row.id);
  const [access, filters] = await Promise.all([
    discoverableFieldsFor(viewerId, ids),
    relationFilterSets(viewerId, ids),
  ]);
  const now = Date.now();
  const scored: ScoredCandidate[] = [];
  for (const row of candidates) {
    const extras = meta.get(row.id);
    const allow = access.get(row.id);
    if (!extras || !allow) continue;
    const rejection = hardReject({
      viewerId, candidateId: row.id, viewerBanned, candidateBanned: row.bannedAt !== null,
      existingPair: filters.existing.has(row.id), blocked: filters.blocked.has(row.id),
      dismissed: filters.dismissed.has(row.id), candidateAge: row.age,
      profileCompleted: row.profileCompleted, visibility: allow.visibility, flags: allow.flags,
    });
    if (rejection !== null) continue;
    const safe = toSafeFeatures(row, { ...extras, tribeIds: tribes.get(row.id) ?? [] }, allow.country, ABSENT);
    scored.push(scoreFollowSuggestion(safe, viewer, { now, communication: ABSENT }));
  }
  return { suggestions: mmrSelect(scored, TOP_N).map(toFollowSuggestionDto) };
}
