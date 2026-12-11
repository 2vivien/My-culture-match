import { eq } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { loveProfileSchema, LOVE_QUESTIONS, sensitiveCategoriesInProfile, type LoveProfileAnswers } from './love.profile';
import { loveQuestionnairesCompletedTotal } from '../../infrastructure/monitoring/metrics';
import { sensitiveNotice, type SensitiveCategory } from './love.guardrails';
import { loveQuestionnaireSuggestions, type LoveQuestionnaireSuggestions } from './love.profile-bridge';
import { redis } from '../../infrastructure/redis';
import { loveCandidatesKey } from './love.blocks';

export interface LoveProfileDto { completed: boolean; answers: LoveProfileAnswers | null; questions: typeof LOVE_QUESTIONS; suggestions?: LoveQuestionnaireSuggestions; ignoredCategories?: SensitiveCategory[]; notice?: string }

/** Réponses enregistrées, ou null si la personne n'a pas encore fait le questionnaire (ou si elles sont illisibles). */
export async function getLoveProfileAnswers(userId: string): Promise<LoveProfileAnswers | null> {
  const [row] = await db.select({ answers: schema.loveProfiles.answers }).from(schema.loveProfiles).where(eq(schema.loveProfiles.userId, userId)).limit(1);
  if (!row) return null;
  const parsed = loveProfileSchema.safeParse(row.answers);
  return parsed.success ? parsed.data : null;
}

/**
 * Suggestions de questionnaire issues du seul profil général de la personne.
 * Lecture seule : rien n'est enregistré ni scoré tant qu'elle ne valide pas
 * elle-même chaque étape dans le questionnaire Love.
 */
export async function getLoveSuggestions(userId: string): Promise<LoveQuestionnaireSuggestions> {
  const [row] = await db.select({
    values: schema.users.values, criteria: schema.users.criteria,
    intention: schema.users.intention, diaspora: schema.users.diaspora,
  }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return loveQuestionnaireSuggestions(row ?? {});
}

export async function getLoveProfile(userId: string): Promise<LoveProfileDto> {
  const answers = await getLoveProfileAnswers(userId);
  const suggestions = await getLoveSuggestions(userId);
  return {
    completed: answers !== null, answers, questions: LOVE_QUESTIONS,
    ...(Object.keys(suggestions).length > 0 ? { suggestions } : {}),
  };
}

/** PUT /api/love/profile — première réponse ou modification ultérieure. */
export async function saveLoveProfile(userId: string, answers: LoveProfileAnswers): Promise<LoveProfileDto> {
  const firstCompletion = (await getLoveProfileAnswers(userId)) === null;
  await db.insert(schema.loveProfiles)
    .values({ userId, answers })
    .onConflictDoUpdate({ target: schema.loveProfiles.userId, set: { answers, updatedAt: new Date() } });
  await redis.del(loveCandidatesKey(userId));
  if (firstCompletion) loveQuestionnairesCompletedTotal.inc();
  const dto = await getLoveProfile(userId);
  // Transparence : ces éléments sont conservés sur le profil mais n'influencent jamais les recherches.
  const ignoredCategories = sensitiveCategoriesInProfile(answers);
  return ignoredCategories.length > 0
    ? { ...dto, ignoredCategories, notice: sensitiveNotice(ignoredCategories).trim() }
    : dto;
}
