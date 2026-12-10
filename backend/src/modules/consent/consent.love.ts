/**
 * Adaptateur consentement Love batché (spec §7). Même règle que canLikeForLove,
 * en nombre fixe de requêtes. Les blocages/bannissements sont déjà filtrés par
 * love.admissibility.ts : ce helper ne porte que loveEnabled/proposal/visibilité.
 */
import { DEFAULT_VISIBILITIES } from './consent.defaults';
import { visibilityAllows } from './consent.policy';
import { relationContext } from './consent.relations';
import { getConsentSettings } from './consent.service';

export async function loveLikeAllowedFor(viewerId: string, targetIds: string[]): Promise<Map<string, boolean>> {
  const out = new Map<string, boolean>();
  const ids = [...new Set(targetIds)].filter((id) => id !== viewerId);
  if (ids.length === 0) return out;
  const [viewer, context] = await Promise.all([getConsentSettings(viewerId), relationContext(viewerId, ids)]);
  if (!viewer.loveEnabled) {
    for (const id of ids) out.set(id, false);
    return out;
  }
  for (const id of ids) {
    const settings = context.settings.get(id);
    // Sans réglages persistés, canLikeForLove créerait des défauts loveEnabled=false : même rejet.
    const allowed = settings !== undefined && settings.loveEnabled && settings.loveProposalEnabled
      && visibilityAllows(settings.loveLikeVisibility ?? DEFAULT_VISIBILITIES.loveLikeVisibility, context.flagsFor(id));
    out.set(id, allowed);
  }
  return out;
}
