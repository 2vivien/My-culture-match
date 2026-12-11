import { describe, expect, it } from 'vitest';
import { filterCheckinRecipients } from '../../../src/modules/location/map-checkins.realtime';

const friends = new Set(['a', 'b', 'c']);
const blocked = new Set(['b']);
const audience = new Set(['a']);

describe('realtime — mêmes gates que la lecture', () => {
  it('none ne notifie personne', () => {
    expect(filterCheckinRecipients(friends, blocked, audience, 'none')).toEqual([]);
  });

  it('mutual_friends notifie les amis mutuels non bloqués', () => {
    expect(filterCheckinRecipients(friends, blocked, audience, 'mutual_friends')).toEqual(['a', 'c']);
  });

  it('close_friends croise avec la location_audience', () => {
    expect(filterCheckinRecipients(friends, blocked, audience, 'close_friends')).toEqual(['a']);
    expect(filterCheckinRecipients(friends, blocked, new Set<string>(), 'close_friends')).toEqual([]);
  });
});
