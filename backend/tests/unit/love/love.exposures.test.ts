import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPOSURE_EVENT_TYPE } from '../../../src/modules/love/love.pair-signals';

/** Garde-fou : la nouveauté ne comptabilise que les impressions (autorité 02 §10). */
describe('love — expositions comptées dans la nouveauté', () => {
  it('une exposition est un evenement impression', () => {
    expect(EXPOSURE_EVENT_TYPE).toBe('impression');
    const sql = readFileSync(new URL('../../../src/modules/love/love.interactions.ts', import.meta.url), 'utf8');
    expect(sql).toContain('eq(schema.loveEvents.eventType, EXPOSURE_EVENT_TYPE)');
    expect(sql).toContain('eq(schema.loveEvents.userId, viewerId)');
  });
});
