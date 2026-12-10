import type { CommunityConfig } from '../config/community.config';
import type { CodeCount } from './community.types';
import { bayes, normTokens } from './normalize';

/** t.cultures : (1) texte via CULTURE_VOCAB, (2) culture_codes des actifs, (3) []. */
export function deriveCultures(text: string | null | undefined, codes: readonly CodeCount[], cfg: CommunityConfig): string[] {
  const tokens = new Set(normTokens(text));
  const fromText = Object.entries(cfg.cultureVocab)
    .filter(([, aliases]) => aliases.some((a) => tokens.has(a)))
    .map(([code]) => code).sort();
  if (fromText.length > 0) return fromText.slice(0, cfg.cultureTop);
  return codes.slice(0, cfg.cultureTop).map((c) => c.code);
}

/** K = 0,5 si pays ou cultures absents ; sinon bayes(1[pays ∈ cultures], 1) = 6/11 ou 5/11. */
export function cultureFit(country: string | null, cultures: readonly string[], cfg: CommunityConfig): number {
  if (!country || cultures.length === 0) return 0.5;
  return bayes(cultures.includes(country) ? 1 : 0, 1, 0.5, cfg.kShrink);
}
