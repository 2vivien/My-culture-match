import { describe, it, expect } from 'vitest';
import {
  CLIENT_ALLOWED_EVENTS, FOLLOW_SENT_STATUSES, hasSensitiveValue,
  isClientAllowedEvent, isProductEvent, isServerOnlyEvent, sanitizeProperties, validateEventProperties,
} from '../../../src/modules/analytics/product-events.policy';

describe('product_events — taxonomie et frontière client/serveur', () => {
  it('n accepte que les événements instrumentables', () => {
    expect(isProductEvent('feed_impression')).toBe(true);
    expect(isProductEvent('user_blocked')).toBe(true);
    expect(isProductEvent('follow_sent')).toBe(true);
    expect(isProductEvent('follow_accepted')).toBe(true);
    expect(isProductEvent('connection_sent')).toBe(false);
    expect(isProductEvent('connection_accepted')).toBe(false);
    for (const event of ['impression', 'love_like', 'love_pass', 'love_request_sent', 'love_request_accepted'] as const) {
      expect(isProductEvent(event)).toBe(true);
    }
    expect(isProductEvent('anything_else')).toBe(false);
    expect(isProductEvent('follow_declined')).toBe(true);
    expect(isProductEvent('love_request_declined')).toBe(true);
    expect(isProductEvent('love_request_cancelled')).toBe(true);
    expect(isServerOnlyEvent('love_request_cancelled')).toBe(true);
  });

  it('réserve toute la taxonomie au backend : aucun émetteur client réel', () => {
    expect(CLIENT_ALLOWED_EVENTS).toEqual([]);
    expect(isClientAllowedEvent('love_like')).toBe(false);
    expect(isServerOnlyEvent('love_like')).toBe(true);
    expect(isServerOnlyEvent('impression')).toBe(true);
    expect(isServerOnlyEvent('connection_sent')).toBe(false);
  });
});

describe('product_events — allowlist stricte par événement', () => {
  it('ne garde que les propriétés nommées par le schéma de l’événement', () => {
    expect(sanitizeProperties('follow_sent', {
      status: FOLLOW_SENT_STATUSES[1], email: 'alice@example.com', nested: { a: 1 }, extra: 'x',
    })).toEqual({ status: FOLLOW_SENT_STATUSES[1] });
    expect(sanitizeProperties('impression', { count: 7, source: 'feed' })).toEqual({ count: 7 });
    expect(sanitizeProperties('love_like', { anything: 'x' })).toEqual({});
    expect(sanitizeProperties('follow_sent', null)).toEqual({});
  });

  it('rejette les valeurs hors bornes, non entières, non finies ou hors enum', () => {
    expect(sanitizeProperties('impression', { count: 101 })).toEqual({});
    expect(sanitizeProperties('impression', { count: -1 })).toEqual({});
    expect(sanitizeProperties('impression', { count: 1.5 })).toEqual({});
    expect(sanitizeProperties('impression', { count: Number.NaN })).toEqual({});
    expect(sanitizeProperties('impression', { count: Number.POSITIVE_INFINITY })).toEqual({});
    expect(sanitizeProperties('follow_sent', { status: 'APPROVED' })).toEqual({});
  });

  it('détecte email, téléphone, URL et coordonnées dans les chaînes restantes', () => {
    for (const value of ['alice@example.com', 'Mon numéro est 22912345678', '229 12 34 56',
      'voir https://exemple.com/x', 'www.exemple.com', '48.8566,2.3522', 'lat 48.8566']) {
      expect(hasSensitiveValue(value)).toBe(true);
    }
    expect(hasSensitiveValue('checkbox')).toBe(false);
    expect(sanitizeProperties('follow_sent', { status: 'Mon numéro est 22912345678' })).toEqual({});
  });

  it('valide strictement côté route : clé inconnue, valeur invalide ou event inconnu', () => {
    expect(validateEventProperties('follow_sent', { status: FOLLOW_SENT_STATUSES[0] })).toEqual({ ok: true });
    expect(validateEventProperties('follow_sent', undefined)).toEqual({ ok: true });
    expect(validateEventProperties('follow_sent', { status: FOLLOW_SENT_STATUSES[0], extra: 1 }))
      .toEqual({ ok: false, code: 'PRODUCT_EVENT_INVALID_PROPERTIES' });
    expect(validateEventProperties('impression', { count: 1e12 }))
      .toEqual({ ok: false, code: 'PRODUCT_EVENT_INVALID_PROPERTIES' });
    expect(validateEventProperties('unknown', {}))
      .toEqual({ ok: false, code: 'PRODUCT_EVENT_UNKNOWN' });
  });
});
