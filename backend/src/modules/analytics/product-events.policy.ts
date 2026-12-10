/** Taxonomie instrumentable (ANALYTICS_EVENTS) + signaux ADR-008. Aucune donnée sensible. */
export const PRODUCT_EVENTS = [
  'signup_started', 'signup_completed', 'onboarding_started', 'onboarding_completed', 'profile_completed',
  'culture_explored', 'profile_viewed', 'match_generated', 'match_explained_viewed',
  'connection_sent', 'connection_accepted', 'first_message_sent', 'first_message_replied', 'conversation_started',
  'report_submitted', 'user_blocked', 'retention_D1', 'retention_D7', 'retention_D30',
  'feed_impression', 'post_open', 'post_like', 'tribe_impression', 'tribe_join', 'tribe_dismiss', 'search_performed',
] as const;
export type ProductEvent = (typeof PRODUCT_EVENTS)[number];

const FORBIDDEN = /email|phone|password|token|secret|ethnic|birthdate|address|latitude|longitude|country|region|ip/i;

/** Filtre les propriétés : scalaires, clés sûres, 12 champs max, 120 caractères max. */
export function sanitizeProperties(input: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  for (const [key, value] of Object.entries(input)) {
    if (Object.keys(out).length >= 12 || FORBIDDEN.test(key)) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 120);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}

export const isProductEvent = (v: string): v is ProductEvent => (PRODUCT_EVENTS as readonly string[]).includes(v);
