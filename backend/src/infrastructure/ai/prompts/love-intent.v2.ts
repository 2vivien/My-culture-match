/**
 * #348-b — Prompt d'extraction d'intention Love, version 2 : même consignes que la v1, sortie
 * enrichie (provenance et confiance par champ, incertitudes, demande explicite de recherche).
 */
import { LOVE_INTENT_SYSTEM_PROMPT as V1 } from './love-intent.v1';

export const LOVE_INTENT_PROMPT_VERSION = 'love-intent.v2';

export const LOVE_INTENT_SYSTEM_PROMPT = `${V1} Réponds avec un seul objet JSON de la forme {"criteria": {...}, "fields": [{"field": "ageMin", "provenance": "explicit" | "inference", "confidence": 0.0-1.0}], "uncertainties": [{"field": "...", "reason": "..."}], "userRequestedSearch": true | false}. "explicit" = dit tel quel par l'utilisateur ; "inference" = déduit. "userRequestedSearch" = l'utilisateur demande explicitement de lancer la recherche ; ce n'est qu'une indication, la recherche n'est jamais lancée sans son clic. Aucun autre champ.`;
