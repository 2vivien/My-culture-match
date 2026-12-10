import { describe, expect, it } from 'vitest';
import type { ViewerFeatures } from '../../../src/modules/recommendation/community/community.types';
import { resolveViewerFeatures, type ViewerSignalRows } from '../../../src/modules/feed/feed.viewer-signals';

const NOW = new Date('2026-01-01T00:00:00Z').getTime();
const DAY = 86_400_000;
const base: ViewerFeatures = {
  id: 'u1', values: ['jazz'], languages: ['fr'], country: 'FR', region: 'IDF', diaspora: null,
  joinedTopics: [], hasFollows: false, locationConsent: false,
};
const signalRows: ViewerSignalRows = {
  joinedTopics: [{ topic: 'Jazz', joinedAt: new Date(NOW - 10 * DAY) }],
  hasActiveFollow: true,
  locationSettings: { ghostMode: false, expiresAt: null },
};

describe('feed — signaux communauté réels du viewer', () => {
  it('flag OFF : contexte legacy intact même si des signaux sont disponibles', () => {
    expect(resolveViewerFeatures(false, base, signalRows, true, NOW)).toEqual(base);
    expect(base).toEqual({ ...base, joinedTopics: [], hasFollows: false, locationConsent: false });
  });

  it('flag ON : topics rejoints (token + âge), vrais follows et consentement position', () => {
    const viewer = resolveViewerFeatures(true, base, signalRows, true, NOW);
    expect(viewer.joinedTopics).toEqual([{ token: 'Jazz', ageDays: 10 }]);
    expect(viewer.hasFollows).toBe(true);
    expect(viewer.locationConsent).toBe(true);
    expect(base.joinedTopics).toEqual([]);
  });

  it('lignes absentes : défauts sûrs, pas de consentement sans opt-in', () => {
    const empty: ViewerSignalRows = { joinedTopics: [], hasActiveFollow: false, locationSettings: null };
    expect(resolveViewerFeatures(true, base, empty, false, NOW)).toEqual(base);
    expect(resolveViewerFeatures(true, base, null, true, NOW)).toBe(base);
    expect(resolveViewerFeatures(true, base, { ...empty, hasActiveFollow: true }, false, NOW).locationConsent).toBe(false);
  });

  it('ghost mode et expiration désactivent le consentement', () => {
    expect(resolveViewerFeatures(true, base, { ...signalRows, locationSettings: { ghostMode: true, expiresAt: null } }, true, NOW).locationConsent).toBe(false);
    expect(resolveViewerFeatures(true, base, { ...signalRows, locationSettings: { ghostMode: false, expiresAt: new Date(NOW - 1000) } }, true, NOW).locationConsent).toBe(false);
    expect(resolveViewerFeatures(true, base, { ...signalRows, locationSettings: { ghostMode: false, expiresAt: new Date(NOW + DAY) } }, true, NOW).locationConsent).toBe(true);
  });
});
