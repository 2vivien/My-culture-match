import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  getConsentSettings: vi.fn(),
  relationContext: vi.fn(),
}));
vi.mock('../../../src/modules/consent/consent.service', () => ({ getConsentSettings: h.getConsentSettings }));
vi.mock('../../../src/modules/consent/consent.relations', () => ({ relationContext: h.relationContext }));
import { loveLikeAllowedFor } from '../../../src/modules/consent/consent.love';

const settings = (over: Record<string, unknown> = {}) => ({
  loveEnabled: true, loveProposalEnabled: true, loveLikeVisibility: 'everyone', ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.getConsentSettings.mockResolvedValue(settings());
  h.relationContext.mockResolvedValue({ settings: new Map(), flagsFor: () => ({ friend: false, fof: false, nearby: false }) });
});

describe('adaptateur consentement Love batché', () => {
  it('viewer désactivé ⇒ tout rejeté', async () => {
    h.getConsentSettings.mockResolvedValue(settings({ loveEnabled: false }));
    const out = await loveLikeAllowedFor('viewer', ['a', 'b']);
    expect([...out.values()]).toEqual([false, false]);
  });

  it('cible sans réglages persistés ⇒ rejet fail-closed (défaut loveEnabled=false)', async () => {
    expect((await loveLikeAllowedFor('viewer', ['a'])).get('a')).toBe(false);
  });

  it('loveProposalEnabled=false ou visibilité nobody ⇒ rejet', async () => {
    h.relationContext.mockResolvedValue({
      settings: new Map([['a', settings({ loveProposalEnabled: false })], ['b', settings({ loveLikeVisibility: 'nobody' })]]),
      flagsFor: () => ({ friend: false, fof: false, nearby: false }),
    });
    const out = await loveLikeAllowedFor('viewer', ['a', 'b']);
    expect(out.get('a')).toBe(false);
    expect(out.get('b')).toBe(false);
  });

  it('cible éligible ⇒ accepté, soi-même exclu', async () => {
    h.relationContext.mockResolvedValue({
      settings: new Map([['a', settings()]]),
      flagsFor: () => ({ friend: false, fof: false, nearby: false }),
    });
    const out = await loveLikeAllowedFor('viewer', ['viewer', 'a']);
    expect(out.has('viewer')).toBe(false);
    expect(out.get('a')).toBe(true);
  });
});
