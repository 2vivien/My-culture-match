import { and, eq, inArray, isNotNull, or } from 'drizzle-orm';
import { db, schema } from '../../infrastructure/database';
import { CONSENT_RELATION_LIMIT } from './consent.constants';
import { DEFAULT_VISIBILITIES } from './consent.defaults';
import { fieldAccess, visibilityAllows, type FieldAccess, type RelationFlags } from './consent.policy';
import { relationContext } from './consent.relations';

export interface DiscoverableAccess extends FieldAccess {
  discoverable: boolean;
  requestable: boolean;
  flags: RelationFlags;
  visibility: { discovery: string; request: string; profile: string };
}

/**
 * Découvrabilité, droit de demande et champs visibles pour plusieurs cibles, en un nombre fixe
 * de requêtes. Mêmes règles que canDiscover/canRequestFollow/canViewField, sans N+1.
 */
export async function discoverableFieldsFor(
  viewerId: string,
  targetIds: readonly string[],
): Promise<Map<string, DiscoverableAccess>> {
  const all = { profile: true, photos: true, country: true, relationshipStatus: true };
  const out = new Map<string, DiscoverableAccess>();
  const ids = [...new Set(targetIds)].filter((id) => id !== viewerId);
  const nobody = { friend: false, fof: false, nearby: false };
  const open = { discovery: 'everyone', request: 'everyone', profile: 'everyone' };
  if (targetIds.includes(viewerId)) out.set(viewerId, { ...all, discoverable: true, requestable: true, flags: nobody, visibility: open });
  if (ids.length === 0) return out;

  const [context, blockedRows, bannedRows] = await Promise.all([
    relationContext(viewerId, ids),
    db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId }).from(schema.blocks)
      .where(or(
        and(eq(schema.blocks.blockerId, viewerId), inArray(schema.blocks.blockedId, ids)),
        and(eq(schema.blocks.blockedId, viewerId), inArray(schema.blocks.blockerId, ids)),
      )).limit(CONSENT_RELATION_LIMIT),
    db.select({ id: schema.users.id }).from(schema.users)
      .where(and(inArray(schema.users.id, [viewerId, ...ids]), isNotNull(schema.users.bannedAt)))
      .limit(CONSENT_RELATION_LIMIT),
  ]);
  const blocked = new Set<string>();
  for (const row of blockedRows) {
    if (row.blockerId === viewerId) blocked.add(row.blockedId);
    else if (row.blockedId === viewerId) blocked.add(row.blockerId);
  }
  const banned = new Set(bannedRows.map((row) => row.id));
  for (const id of ids) {
    const settings = context.settings.get(id) ?? DEFAULT_VISIBILITIES;
    const flags = context.flagsFor(id);
    const discoverable = !blocked.has(id) && !banned.has(id) && !banned.has(viewerId)
      && visibilityAllows(settings.discoveryVisibility, flags);
    const requestable = discoverable && visibilityAllows(settings.requestVisibility, flags);
    out.set(id, {
      ...fieldAccess(settings, flags), discoverable, requestable, flags,
      visibility: {
        discovery: settings.discoveryVisibility,
        request: settings.requestVisibility,
        profile: settings.profileVisibility,
      },
    });
  }
  return out;
}
