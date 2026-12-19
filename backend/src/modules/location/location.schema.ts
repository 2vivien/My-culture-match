import { randomUUID } from 'node:crypto';
import { boolean, doublePrecision, pgTable, text, varchar, timestamp, index, primaryKey } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from '../../infrastructure/database/schema';

export const locationVisibility = ['nobody', 'friends', 'friends_of_friends', 'nearby', 'everyone'] as const;
export type LocationVisibility = (typeof locationVisibility)[number];

export const locationPrecision = ['approximate', 'area'] as const;
export type LocationPrecision = (typeof locationPrecision)[number];

/** Privacy policy for People Nearby. One row per user, created lazily. */
export const userLocationSettings = pgTable(
  'user_location_settings',
  {
    userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
    visibility: text('visibility').notNull().default('friends'),
    precision: text('precision').notNull().default('approximate'),
    ghostMode: boolean('ghost_mode').notNull().default(false),
    showDistance: boolean('show_distance').notNull().default(true),
    showActiveStatus: boolean('show_active_status').notNull().default(false),
    audienceMode: text('audience_mode').notNull().default('default'),
    /** Opt-in de la personne qui reçoit : « quelqu'un est près de toi ». Désactivé par défaut. */
    nearbyNotify: boolean('nearby_notify').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('user_location_settings_visibility_idx').on(t.visibility)],
);

export const audienceModes = ['default', 'selected', 'except'] as const;
export type AudienceMode = (typeof audienceModes)[number];

/** Personnes (suivis mutuels) listées par un utilisateur pour son audience de position. */
export const locationAudience = pgTable(
  'location_audience',
  {
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    memberId: text('member_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.memberId] }), index('location_audience_member_idx').on(t.memberId)],
);

/** Amis proches choisis unidirectionnellement (sous-ensemble des suivis mutuels) : seuls les membres voient une présence en visibilité close_friends. */
export const closeFriends = pgTable(
  'close_friends',
  {
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    memberId: text('member_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.ownerId, t.memberId] }), index('idx_close_friends_member').on(t.memberId)],
);

/** Notes éphémères (24h) affichées sur la carte, dans le style Instagram Map. */
export const mapNotes = pgTable(
  'map_notes',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('map_notes_author_idx').on(t.userId), index('map_notes_expires_idx').on(t.expiresAt)],
);

/**
 * #342 — lien privé pour UN destinataire : empreinte SHA-256 du seul secret, coordonnées figées.
 * Aucun lien avec map_checkins : ni snap, ni audience, ni mise à jour quand le check-in change.
 * Le token brut n'est jamais persisté (voir map-share-links.service.ts).
 */
export const mapShareLinks = pgTable(
  'map_share_links',
  {
    id: text('id').primaryKey().$defaultFn(() => randomUUID()),
    tokenHash: text('token_hash').notNull().unique(),
    ownerId: text('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    note: varchar('note', { length: 60 }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('map_share_links_owner_idx').on(t.ownerId), index('map_share_links_expires_idx').on(t.expiresAt)],
);

export const checkinVisibility = ['none', 'close_friends', 'mutual_friends'] as const;
export type CheckinVisibility = (typeof checkinVisibility)[number];

/**
 * Présence éphémère volontaire : PK sur user_id = une seule ligne par personne (republication = UPSERT).
 * Les coordonnées sont arrondies à l'écriture (voir map-checkins.schemas.ts) : aucun jitter à la lecture.
 */
export const mapCheckins = pgTable(
  'map_checkins',
  {
    userId: text('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    note: varchar('note', { length: 100 }),
    noteExpiresAt: timestamp('note_expires_at', { withTimezone: true }),
    visibility: text('visibility').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('map_checkins_expires_idx').on(t.expiresAt),
    index('map_checkins_location_idx').on(t.latitude, t.longitude).where(sql`visibility <> 'none'`),
  ],
);
