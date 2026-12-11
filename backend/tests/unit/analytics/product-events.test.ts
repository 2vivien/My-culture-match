import { describe, it, expect } from 'vitest';
import {
  CLIENT_ALLOWED_EVENTS, isClientAllowedEvent, isProductEvent, isServerOnlyEvent, sanitizeProperties,
} from '../../../src/modules/analytics/product-events.policy';

describe('product_events — taxonomie et sanitisation', () => {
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
  });

  it('réserve toute la taxonomie au backend : aucun émetteur client réel', () => {
    expect(CLIENT_ALLOWED_EVENTS).toEqual([]);
    expect(isClientAllowedEvent('love_like')).toBe(false);
    expect(isServerOnlyEvent('love_like')).toBe(true);
    expect(isServerOnlyEvent('impression')).toBe(true);
    expect(isServerOnlyEvent('connection_sent')).toBe(false);
  });

  it('supprime les clés sensibles et les valeurs non scalaires', () => {
    const out = sanitizeProperties({ email: 'a@b.c', ethnicity: 'x', latitude: 1, country: 'SN', ok: 'yes', nested: { a: 1 }, n: 3, bad: Number.NaN });
    expect(out).toEqual({ ok: 'yes', n: 3 });
  });

  it('rejette une valeur contenant un email ou des coordonnées, sans toucher aux autres propriétés', () => {
    const out = sanitizeProperties({ source: 'checkbox', contact: 'jean@example.com', geo: '48.8566,2.3522', ok: 'yes' });
    expect(out).toEqual({ source: 'checkbox', ok: 'yes' });
  });

  it('borne longueur et nombre de champs', () => {
    const input: Record<string, string> = {};
    for (let i = 0; i < 20; i++) input[`k${i}`] = 'x'.repeat(200);
    const out = sanitizeProperties(input);
    expect(Object.keys(out)).toHaveLength(12);
    expect(out['k0']).toHaveLength(120);
    expect(sanitizeProperties(null)).toEqual({});
  });
});
