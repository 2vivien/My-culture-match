import { jaccard } from './normalize';

/** L = Jaccard(langues du viewer, top langues actives). Codes jamais exposés au client. */
export function languageFit(viewerLanguages: readonly string[], activeCodes: readonly string[]): number {
  if (activeCodes.length === 0) return 0.5;
  return jaccard(viewerLanguages, activeCodes);
}
