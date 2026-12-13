/**
 * #348 — Schéma des critères Love et analyse déterministe. Module pur (aucun réseau, aucun
 * provider) : partagé par l'extracteur d'intention et la zone conversationnelle.
 */
import { z } from 'zod';
import { stripSensitiveKeywords } from './love.guardrails';

export const criteriaSchema = z.object({
  ageMin: z.number().int().min(18).max(100).optional(),
  ageMax: z.number().int().min(18).max(100).optional(),
  genders: z.array(z.enum(['female', 'male', 'non-binary'])).max(3).optional(),
  countries: z.array(z.string().trim().min(2).max(80)).max(10).optional(),
  relationshipGoal: z.enum(['serious', 'casual', 'friendship', 'open']).optional(),
  keywords: z.array(z.string().trim().min(2).max(40)).max(12).optional(),
  distanceKm: z.number().min(1).max(5000).optional(),
  communication: z.enum(['frequent', 'daily', 'weekly', 'spontaneous', 'none']).optional(),
  conflictStyle: z.enum(['immediate', 'distance', 'reflect', 'written', 'depends']).optional(),
})
  // #345 : sortie fermée. Toute propriété inconnue (identifiant de profil, score, rang…) invalide
  // la sortie du modèle, qui retombe alors sur l'analyse déterministe ; rien n'est retiré en silence.
  .strict()
  .superRefine((v, ctx) => {
  if (v.ageMin !== undefined && v.ageMax !== undefined && v.ageMin > v.ageMax) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['ageMin'], message: 'ageMin must be <= ageMax' });
  }
});

export type LoveSearchCriteria = z.infer<typeof criteriaSchema>;

/**
 * Valide un objet de critères déjà structuré (conversation IA, adaptateurs) sans repasser par
 * le texte : même schéma que le parseur et même garde-fou sensible sur les mots-clés que
 * `parseLoveQuery`. Lève si l'objet est invalide ; l'appelant décide du repli (clarification).
 */
export function validateCriteria(input: LoveSearchCriteria): LoveSearchCriteria {
  const parsed = criteriaSchema.parse(input);
  return { ...parsed, keywords: stripSensitiveKeywords(parsed.keywords) };
}

function normalized(value: string | null | undefined): string {
  return (value ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Analyse sans modèle : repli de toute panne ou sortie invalide du LLM. */
export function deterministicParse(query: string): LoveSearchCriteria {
  const q = normalized(query);
  const ages = q.match(/(?:entre|de)\s*(\d{2})\s*(?:et|a|à|-)\s*(\d{2})/);
  const criteria: LoveSearchCriteria = {};
  if (ages) { criteria.ageMin = Number(ages[1]); criteria.ageMax = Number(ages[2]); }
  if (/femme|femmes|une femme/.test(q)) criteria.genders = ['female'];
  else if (/homme|hommes|un homme/.test(q)) criteria.genders = ['male'];
  if (/serieuse|serieux|engagement|long terme|mariage/.test(q)) criteria.relationshipGoal = 'serious';
  else if (/sans engagement|casual|legere/.test(q)) criteria.relationshipGoal = 'casual';
  if (/pres|proche|voisin|voisine|ma region/.test(q)) criteria.distanceKm = 50;
  // Préférences déclarées (Q6-Q8 du questionnaire) : signal souple du classement, jamais un filtre.
  if (/tous les jours|chaque jour|quotidien/.test(q)) criteria.communication = 'daily';
  else if (/quelques fois par semaine|plusieurs fois par semaine/.test(q)) criteria.communication = 'weekly';
  else if (/spontane/.test(q)) criteria.communication = 'spontaneous';
  else if (/en continu|tout le temps|tres souvent/.test(q)) criteria.communication = 'frequent';
  if (/immediatement/.test(q)) criteria.conflictStyle = 'immediate';
  else if (/avec du recul|prendre du recul|\brecul\b/.test(q)) criteria.conflictStyle = 'distance';
  else if (/reflechi|reflechir/.test(q) || q.includes('reflechir')) criteria.conflictStyle = 'reflect';
  else if (/par ecrit|d'abord par message|ecrire d'abord/.test(q)) criteria.conflictStyle = 'written';
  const keywords = ['voyage', 'voyager', 'culture', 'musique', 'sport', 'lecture', 'cuisine', 'famille', 'ouvert', 'ouverte', 'spirituel', 'aventure'];
  criteria.keywords = keywords.filter((k) => q.includes(k));
  const parsed = criteriaSchema.safeParse(criteria);
  if (parsed.success) return parsed.data;
  // Âges incohérents ou hors bornes saisis par l'utilisateur (« entre 40 et 30 », « entre 12 et 15 ») :
  // on ignore la tranche d'âge plutôt que de faire échouer toute la recherche.
  const withoutAges = { ...criteria };
  delete withoutAges.ageMin;
  delete withoutAges.ageMax;
  return criteriaSchema.parse(withoutAges);
}
