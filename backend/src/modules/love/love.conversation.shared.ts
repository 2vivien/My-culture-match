/** Contrat et helpers partagés de la conversation Love (inchangés). */
import { z } from 'zod';
import { audioMetaSchema } from '../agent/agent.turn';
import type { LoveSearchCriteria } from './love.ai';
import type { SensitiveCategory } from './love.guardrails';
import type { IntentExtraction } from '../agent/intent-extractor';

/**
 * #346 — Un tour = un seul message. L'historique est relu côté serveur (agent_messages) :
 * le client ne renvoie plus la conversation, il la désigne. Sans `conversationId`, une
 * conversation Love est créée. `clientMessageId` rend l'envoi idempotent (double clic, rejeu réseau).
 */
export const loveConversationSchema = z.object({
  conversationId: z.string().trim().min(1).max(64).optional(),
  clientMessageId: z.string().trim().min(1).max(64),
  message: z.string().trim().min(1).max(1000),
  channel: z.enum(['text', 'audio_transcript']).default('text'),
  /** #349-c : métadonnées de dictée (jamais l'audio), seulement avec le canal audio_transcript. */
  audio: audioMetaSchema.optional(),
}).strict().refine((t) => !t.audio || t.channel === 'audio_transcript', { path: ['audio'], message: 'audio réservé au canal audio_transcript' });
export type LoveConversationInput = z.infer<typeof loveConversationSchema>;

/**
 * Sortie d'un tour de conversation (#345) : jamais de profils. Au mieux une proposition de
 * recherche signée, que seule une action explicite de l'utilisateur exécute (POST /love/searches).
 */
export type LoveConversationResult = {
  /** Conversation serveur du tour (#346) : ajoutée par l'orchestrateur, jamais par la zone LLM. */
  conversationId?: string;
  reply: string;
  phase: 'clarifying' | 'proposal';
  criteria: LoveSearchCriteria;
  missing: string[];
  remainingSearches: number;
  ignored: SensitiveCategory[];
  /**
   * Présente uniquement en phase `proposal` : ajoutée par la route (snapshot `proposed`, #346),
   * jamais par la conversation elle-même.
   */
  confirmation?: { snapshotId: string; criteriaHash: string; expiresAt: string };
  /** #348-b : l'utilisateur a demandé la recherche ; met seulement la carte en avant, ne lance rien. */
  userRequestedSearch?: boolean;
  /** Détail interne de l'extraction (signaux) ; retiré avant la réponse HTTP. */
  extraction?: IntentExtraction;
};

/** POST /love/searches : le client ne désigne que la proposition ; les critères viennent du snapshot. */
export const loveSearchConfirmSchema = z.object({
  snapshotId: z.string().trim().min(1).max(64),
}).strict();

export const PROPOSAL_REPLY = 'J’ai ce qu’il me faut. Vérifie les critères ci-dessous, puis lance la recherche quand tu veux : je ne la lance pas sans ton accord.';

/**
 * Question de suivi sur la préférence de communication, seulement quand ni le profil
 * questionnaire ni la demande ne la déclarent. Passable : la réponse éventuelle est
 * parsée au tour suivant et transmise au moteur comme critère souple.
 */
export const COMMUNICATION_FOLLOW_UP =
  'Petite question pour mieux classer la suite : tu préfères communiquer chaque jour, quelques fois par semaine, spontanément, ou sans préférence ? Tu peux passer si tu veux.';

export function preferencesFollowUp(hasCommunication: boolean): string | undefined {
  return hasCommunication ? undefined : COMMUNICATION_FOLLOW_UP;
}

export function missingCriteria(criteria: LoveSearchCriteria): string[] {
  const missing: string[] = [];
  if (!criteria.genders?.length) missing.push('gender');
  if (criteria.ageMin === undefined && criteria.ageMax === undefined) missing.push('age');
  if (!criteria.relationshipGoal) missing.push('goal');
  return missing;
}

/** Question de clarification sur le premier critère obligatoire manquant (aucun appel moteur). */
export function replyForClarify(missing: string[]): string {
  if (missing[0] === 'gender') return 'D’accord. Tu recherches plutôt une femme, un homme, ou tu es ouvert aux deux ?';
  if (missing[0] === 'age') return 'Très bien. Tu as une tranche d’âge en tête, ou tu préfères que je laisse ce critère ouvert ?';
  if (missing[0] === 'goal') return 'Et côté relation, tu recherches plutôt quelque chose de sérieux, sans engagement, ou tu préfères voir où ça mène ?';
  return 'J’ai compris. Peux-tu préciser un peu ta recherche ?';
}

export const EMPTY_RESULTS_REPLY =
  'Je n’ai trouvé aucun profil qui respecte à la fois tes critères et les règles de consentement pour le moment. Tu peux élargir la tranche d’âge, la distance ou l’objectif, puis relancer.';

/**
 * Texte de la phase résultats, dérivé uniquement du nombre de profils renvoyés par le moteur (#345) :
 * zéro résultat produit un état vide explicite, jamais un message de succès.
 */
export function replyForOutcome(count: number): string {
  if (count <= 0) return EMPTY_RESULTS_REPLY;
  if (count === 1) return 'Voilà le seul profil qui correspond à tes critères et aux règles de consentement.';
  return `Voilà ${count} profils qui correspondent à tes critères et aux règles de consentement, dans l’ordre calculé par le moteur.`;
}
