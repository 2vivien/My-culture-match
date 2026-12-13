/**
 * Curseur de pagination du feed (#351) : clé de classement + identifiant de
 * départage, encodés en base64url opaque.
 *
 * L'ordre total est déterministe : clé décroissante, puis id décroissant
 * (comparaison par points de code, jamais locale-dépendante). Une page
 * suivante ne contient que les items strictement après le curseur dans cet
 * ordre : une insertion concurrente en tête de liste ne peut ni répéter ni
 * omettre les items des pages suivantes, contrairement à un offset.
 */

export interface FeedCursor {
  /** Clé de classement : score calculé, score SQL ou epoch ms selon le filtre. */
  k: number;
  /** Departage temporeel secondaire (epoch ms), quand le classement l'exige (Hot). */
  t?: number;
  /** Identifiant du dernier item de la page précédente (départage final). */
  id: string;
}

/** Comparaison d'id stable entre environnements (points de code Unicode). */
export function compareIdDesc(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? 1 : -1;
}

export function encodeFeedCursor(cursor: FeedCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

/**
 * Décode un curseur client. Tolérant : absent, malformé ou ancien curseur
 * numérique (offsets pré-#351) → `null` (première page). Le schéma HTTP
 * restreint déjà le charset ; aucune donnée du curseur n'est jamais fiable
 * au-delà de valeurs numériques et d'un id opposés aux lignes réelles.
 */
export function decodeFeedCursor(raw: string | undefined | null): FeedCursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as unknown;
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { k, t, id } = parsed as { k?: unknown; t?: unknown; id?: unknown };
    if (typeof k !== 'number' || !Number.isFinite(k)) return null;
    if (typeof id !== 'string' || id.length === 0) return null;
    if (t !== undefined && (typeof t !== 'number' || !Number.isFinite(t))) return null;
    return t === undefined ? { k, id } : { k, t, id };
  } catch {
    return null;
  }
}

/** Vrai si (key, id) se trouve strictement après le curseur dans l'ordre décroissant. */
export function isAfterCursor(key: number, id: string, cursor: FeedCursor | null): boolean {
  if (!cursor) return true;
  if (key !== cursor.k) return key < cursor.k;
  return id < cursor.id;
}

/**
 * Page suivante d'une liste déjà triée (clé desc, id desc) : items après le
 * curseur, bornés à `limit`, avec le curseur de la page suivante quand il
 * reste des items. Page vide au-delà de la fin → `nextCursor: null`.
 */
export function pageAfterCursor<T extends { key: number; id: string }>(
  sorted: readonly T[],
  cursor: FeedCursor | null,
  limit: number,
): { items: T[]; nextCursor: string | null } {
  const after = cursor ? sorted.filter((item) => isAfterCursor(item.key, item.id, cursor)) : [...sorted];
  const items = after.slice(0, limit);
  const last = items[items.length - 1];
  const nextCursor = last && after.length > items.length
    ? encodeFeedCursor({ k: last.key, id: last.id })
    : null;
  return { items, nextCursor };
}
