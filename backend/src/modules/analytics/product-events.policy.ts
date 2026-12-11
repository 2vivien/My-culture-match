/** Taxonomie instrumentable (ANALYTICS_EVENTS) + signaux ADR-008. Aucune donnée sensible. */
export const PRODUCT_EVENTS = [
  'signup_started', 'signup_completed', 'onboarding_started', 'onboarding_completed', 'profile_completed',
  'culture_explored', 'profile_viewed', 'match_generated', 'match_explained_viewed',
  'follow_sent', 'follow_accepted', 'follow_declined', 'first_message_sent', 'first_message_replied', 'conversation_started',
  'report_submitted', 'user_blocked', 'retention_D1', 'retention_D7', 'retention_D30',
  'feed_impression', 'post_open', 'post_like', 'tribe_impression', 'tribe_join', 'tribe_dismiss', 'search_performed',
  // `impression` : agrégat d'un getFeed (count). `feed_impression` reste accepté pour les clients HTTP historiques.
  'impression',
  // Love : arêtes nommées dans docs/love-algorithm/04 + transitions de requête (ajoutées à la liste fermée).
  'love_like', 'love_pass', 'love_request_sent', 'love_request_accepted', 'love_request_declined', 'love_request_cancelled',
] as const;
export type ProductEvent = (typeof PRODUCT_EVENTS)[number];

/**
 * Aucun émetteur client réel dans le web aujourd'hui (grep `analytics/event` / `/api/analytics`
 * dans `myculturematch-web/src` : aucun appel). L'ingestion HTTP n'autorise donc aucun
 * événement : tout événement de la taxonomie est réservé au backend, qui l'émet après
 * une action validée. Ce jeu reste volontairement vide jusqu'à l'ajout d'un observation
 * client légitime (ex. `feed_post_visible`), qui sera alors déplacé ici.
 */
export const CLIENT_ALLOWED_EVENTS = [] as const satisfies readonly ProductEvent[];
/** Événements que seul le backend peut écrire (producteurs internes + événements de cycle de vie). */
export const SERVER_ONLY_EVENTS: readonly ProductEvent[] = PRODUCT_EVENTS;
export const isServerOnlyEvent = (event: string): boolean => (SERVER_ONLY_EVENTS as readonly string[]).includes(event);
export const isClientAllowedEvent = (event: string): boolean => (CLIENT_ALLOWED_EVENTS as readonly string[]).includes(event);

const FORBIDDEN = /email|phone|password|token|secret|ethnic|birthdate|address|latitude|longitude|country|region|ip/i;
/** Email, téléphone (≥8 chiffres consécutifs), URL, paire lat,lon ou décimale type coordonnée. */
const SENSITIVE_VALUE = new RegExp([
  String.raw`[^\s@]+@[^\s@]+\.[^\s@]{2,}`,
  String.raw`\+?\d[\d\s().-]{6,}\d|\b\d{8,}\b`,
  String.raw`https?:\/\/\S+|www\.\S+`,
  String.raw`-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}|\b-?\d{1,3}\.\d{4,}\b`,
].join('|'), 'i');

/** Statuts réellement émis par `followUser` : public immédiat ou demande privée en attente. */
export const FOLLOW_SENT_STATUSES = ['ACCEPTED', 'PENDING'] as const;

type PropertyRule =
  | { type: 'string'; values?: readonly string[]; maxLength?: number }
  | { type: 'integer'; min: number; max: number }
  | { type: 'number'; min: number; max: number }
  | { type: 'boolean' };

/**
 * Allowlist stricte par événement : une clé absente du schéma est refusée, pas tronquée.
 * Seuls deux producteurs émettent des propriétés : `follow_sent.status` et `impression.count`.
 */
const EVENT_PROPERTIES: Partial<Record<ProductEvent, Record<string, PropertyRule>>> = {
  follow_sent: { status: { type: 'string', values: FOLLOW_SENT_STATUSES } },
  impression: { count: { type: 'integer', min: 0, max: 100 } },
};

export const hasSensitiveValue = (value: string): boolean => SENSITIVE_VALUE.test(value);

function isValidProperty(value: unknown, rule: PropertyRule): boolean {
  if (rule.type === 'string') return typeof value === 'string'
    && value.length <= (rule.maxLength ?? 120)
    && (!rule.values || (rule.values as readonly string[]).includes(value))
    && !hasSensitiveValue(value);
  if (rule.type === 'integer') return typeof value === 'number' && Number.isInteger(value) && value >= rule.min && value <= rule.max;
  if (rule.type === 'number') return typeof value === 'number' && Number.isFinite(value) && value >= rule.min && value <= rule.max;
  return typeof value === 'boolean';
}

/** Filtre best-effort des producteurs internes : ne garde que les propriétés autorisées et valides. */
export function sanitizeProperties(event: string, input: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out;
  const schema = isProductEvent(event) ? EVENT_PROPERTIES[event] ?? {} : {};
  for (const [key, value] of Object.entries(input)) {
    const rule = schema[key];
    if (!rule || FORBIDDEN.test(key)) continue;
    if (isValidProperty(value, rule)) out[key] = value as string | number | boolean;
  }
  return out;
}

/** Validation stricte pour la route HTTP : clé inconnue ou valeur invalide → rejet explicite. */
export function validateEventProperties(event: string, input: unknown): { ok: boolean; code?: string } {
  if (!isProductEvent(event)) return { ok: false, code: 'PRODUCT_EVENT_UNKNOWN' };
  if (input === undefined) return { ok: true };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, code: 'PRODUCT_EVENT_INVALID_PROPERTIES' };
  const kept = sanitizeProperties(event, input);
  if (Object.keys(kept).length !== Object.keys(input as object).length) return { ok: false, code: 'PRODUCT_EVENT_INVALID_PROPERTIES' };
  return { ok: true };
}

export const isProductEvent = (v: string): v is ProductEvent => (PRODUCT_EVENTS as readonly string[]).includes(v);
