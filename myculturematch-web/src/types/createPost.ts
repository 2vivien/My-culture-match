export interface TribeOption {
  id: string;
  name: string;
  avatar: string;
}

/** Tous les types acceptés par le backend (Community V2 incluse). */
export const POST_TYPES = [
  'Text',
  'Images',
  'Link',
  'Repost',
  'discussion',
  'question',
  'story',
  'recommendation',
  'resource',
  'announcement',
  'poll',
] as const;

export type PostType = (typeof POST_TYPES)[number];

/** Types proposés dans le composeur. `Repost` se crée depuis les actions d'un post. */
export const COMPOSER_POST_TYPES = [
  'Text',
  'Images',
  'Link',
  'discussion',
  'question',
  'story',
  'recommendation',
  'resource',
  'announcement',
  'poll',
] as const;

export type ComposerPostType = (typeof COMPOSER_POST_TYPES)[number];

/** Types structurés qui partagent le formulaire titre + contenu. */
export const STRUCTURED_POST_TYPES = [
  'discussion',
  'question',
  'story',
  'recommendation',
  'resource',
  'announcement',
] as const;

export type StructuredPostType = (typeof STRUCTURED_POST_TYPES)[number];

export function isStructuredPostType(type: string): type is StructuredPostType {
  return (STRUCTURED_POST_TYPES as readonly string[]).includes(type);
}

export interface PostSubmission {
  title: string;
  body?: string;
  mediaUrl?: string;
  linkUrl?: string;
  tribeId?: string;
  flairId?: string;
  /** `Repost` reste possible côté API (créé depuis les actions d'un post). */
  type: PostType;
  tags?: string[];
  /** Champs spécifiques au type `poll`. */
  pollQuestion?: string;
  pollOptions?: string[];
  /** Date ISO 8601 avec offset (ex. `2026-12-01T18:00:00.000Z`). */
  pollClosesAt?: string;
}
