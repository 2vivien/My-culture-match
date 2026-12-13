/**
 * Analyse d'une demande Love. #348 : le schéma et l'analyse déterministe vivent dans
 * love.criteria.ts ; l'appel au modèle passe par l'extracteur d'intention (agnostique du provider).
 */
import { extractLoveIntent, type IntentExtraction } from '../agent/intent-extractor';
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

/**
 * #348-b — Même analyse, avec le détail de l'extraction (provenance, confiance, incertitudes,
 * métadonnées du provider) pour l'écriture des signaux. Les critères sont déjà filtrés.
 */
export async function analyzeLoveRequest(text: string): Promise<{ criteria: LoveSearchCriteria; extraction: IntentExtraction }> {
  const extraction = await extractLoveIntent({ userTurns: [text], locale: 'fr' });
  const criteria = { ...extraction.criteria, keywords: stripSensitiveKeywords(extraction.criteria.keywords) };
  return { criteria, extraction: { ...extraction, criteria } };
}
