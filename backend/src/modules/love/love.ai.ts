/**
 * Analyse d'une demande Love. #348 : le schéma et l'analyse déterministe vivent dans
 * love.criteria.ts ; l'appel au modèle passe par l'extracteur d'intention (agnostique du provider).
 */
import { extractLoveIntent } from '../agent/intent-extractor';
import { stripSensitiveKeywords } from './love.guardrails';
import type { LoveSearchCriteria } from './love.criteria';

export { criteriaSchema, deterministicParse, validateCriteria, type LoveSearchCriteria } from './love.criteria';

/**
 * Critères structurés d'une demande Love. Quelle que soit l'origine (analyse déterministe ou modèle),
 * les mots-clés passent par le garde-fou : aucune catégorie sensible n'atteint le classement.
 */
export async function parseLoveQuery(query: string): Promise<LoveSearchCriteria> {
  const { criteria } = await extractLoveIntent({ userTurns: [query], locale: 'fr' });
  return { ...criteria, keywords: stripSensitiveKeywords(criteria.keywords) };
}
