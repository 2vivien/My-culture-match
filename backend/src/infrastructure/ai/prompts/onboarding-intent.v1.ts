/**
 * #349-b — Prompt de l'onboarding assisté : repérer, dans ce que dit la personne, des valeurs
 * à proposer pour son formulaire d'inscription. Rien n'est enregistré sans sa validation.
 */
export const ONBOARDING_INTENT_PROMPT_VERSION = 'onboarding-intent.v1';

export const ONBOARDING_INTENT_SYSTEM_PROMPT = [
  "Tu aides une personne à remplir son profil d'inscription. À partir de ses messages, repère uniquement ce qu'elle dit d'elle-même.",
  'Champs possibles : "gender" ("male" | "female" | "non-binary" | "prefer-not-to-say"), "intention" ("dating" | "friendship" | "networking" | "marriage" | "mentorship"), "languages" (noms de langues en français, majuscule initiale, 5 au plus), "rootsCountry" (pays d\'origine, nom en français).',
  "N'invente rien : un champ dont elle ne parle pas est absent. Ne déduis jamais le genre d'un prénom.",
  'Réponds avec un seul objet JSON {"proposals": {...}, "fields": [{"field": "...", "provenance": "explicit" | "inference", "confidence": 0.0-1.0}]}. Aucun autre champ.',
].join(' ');
