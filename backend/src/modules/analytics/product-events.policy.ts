/** Taxonomie instrumentable (ANALYTICS_EVENTS) + signaux ADR-008. Aucune donnée sensible. */
export const PRODUCT_EVENTS = [
  'signup_started', 'signup_completed', 'onboarding_started', 'onboarding_completed', 'profile_completed',
  'culture_explored', 'profile_viewed', 'match_generated', 'match_explained_viewed',
  'follow_sent', 'follow_accepted', 'first_message_sent', 'first_message_replied', 'conversation_started',
  'report_submitted', 'user_blocked', 'retention_D1', 'retention_D7', 'retention_D30',
  'feed_impression', 'post_open', 'post_like', 'tribe_impression', 'tribe_join', 'tribe_dismiss', 'search_performed',
  // `impression` : agrégat d'un getFeed (count). `feed_impression` reste accepté pour les clients HTTP historiques.
  'impression',
  // Love : arêtes nommées dans docs/love-algorithm/04 + transitions de requête (ajoutées à la liste fermée).
  'love_like', 'love_pass', 'love_request_sent', 'love_request_accepted',
] as const;
export type ProductEvent = (typeof PRODUCT_EVENTS)[number];

const FORBIDDEN = /email|phone|password|token|secret|ethnic|birthdate|address|latitude|longitude|country|region|ip/i;
/** Motifs simples déjà utilisés dans le repo (auth.schemas) + paire lat,lon : une valeur sensible est rejetée, pas tout le payload. */
const SENSITIVE_VALUE = /[^\s@]+@[^\s@]+\.[^\s@]{2,}|-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}/;

/** Filtre les propriétés : scalaires, clés sûres, valeurs non identifiantes, 12 champs max, 120 caractères max. */
export function sanitizeProperties(input: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [key, value] of Object.entries(input)) {
    if (Object.keys(out).length >= 12 || FORBIDDEN.test(key)) continue;
    if (typeof value === 'string') { if (!SENSITIVE_VALUE.test(value)) out[key] = value.slice(0, 120); }
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}

export const isProductEvent = (v: string): v is ProductEvent => (PRODUCT_EVENTS as readonly string[]).includes(v);
