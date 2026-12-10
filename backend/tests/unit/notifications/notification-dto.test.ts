import { describe, expect, it } from 'vitest';
import { notificationDto } from '../../../src/modules/notifications/notifications.service';

type Row = Parameters<typeof notificationDto>[0];
type Ctx = Parameters<typeof notificationDto>[1];

function row(overrides: Record<string, unknown> = {}): Row {
  return {
    id: 'n-1', userId: 'viewer', actorId: 'actor', type: 'request', action: 'follow_request',
    target: 'actor', metadata: null, createdAt: new Date('2026-01-01T00:00:00Z'), isUnread: true,
    ...overrides,
  } as unknown as Row;
}

function context(options: { discoverable?: boolean; profile?: boolean; photos?: boolean; pending?: boolean } = {}): Ctx {
  const { discoverable = true, profile = true, photos = true, pending = true } = options;
  return {
    actors: new Map([['actor', { id: 'actor', name: 'Alice', username: 'alice', avatar: 'avatar.webp' }]]),
    access: new Map([['actor', {
      discoverable, profile, photos, requestable: true,
      flags: { friend: false, fof: false, nearby: false },
      visibility: { discovery: 'everyone', request: 'everyone', profile: 'everyone' },
    }]]),
    pendingFollowers: new Set(pending ? ['actor'] : []),
  } as unknown as Ctx;
}

describe('P1-3 — DTO de notification à partir du contexte batché', () => {
  it('conserve identité, avatar et action d’un acteur visible', () => {
    const dto = notificationDto(row(), context());
    expect(dto?.user).toMatchObject({ id: 'actor', name: 'Alice', username: 'alice', avatar: 'avatar.webp' });
    expect(dto?.actionable).toBe(true);
    expect(dto?.targetType).toBe('profile');
  });

  it('neutralise l’identité d’un acteur invisible (comportement antérieur inchangé)', () => {
    const dto = notificationDto(row(), context({ discoverable: false }));
    expect(dto?.user.id).toBe('');
    expect(dto?.user.name).not.toBe('Alice');
    expect(dto?.user.avatar).toBeNull();
    expect(dto?.targetType).toBeNull();
  });

  it('masque l’avatar quand les photos ne sont pas visibles', () => {
    const dto = notificationDto(row(), context({ photos: false }));
    expect(dto?.user.id).toBe('actor');
    expect(dto?.user.avatar).toBeNull();
  });

  it('ne rend pas actionnable une demande de suivi disparue', () => {
    expect(notificationDto(row(), context({ pending: false }))?.actionable).toBe(false);
  });
});

describe('P1-4 — invitations de tribu actionnables', () => {
  const invite = (overrides: Record<string, unknown> = {}) => row({
    type: 'invite', action: 'invite', target: 'tribe-1', ...overrides,
  });

  it('rend l’acceptation possible quand l’acteur est visible', () => {
    const dto = notificationDto(invite(), context());
    expect(dto?.actionable).toBe(true);
    expect(dto?.targetType).toBe('tribe');
    expect(dto?.targetId).toBe('tribe-1');
  });

  it('ne rend pas actionnable une invitation d’un acteur invisible', () => {
    expect(notificationDto(invite(), context({ discoverable: false }))?.actionable).toBe(false);
  });

  it('ne rend pas actionnable une invitation sans tribu cible', () => {
    expect(notificationDto(invite({ target: null }), context())?.actionable).toBe(false);
  });
});
