/** Helpers du chemin legacy (déplacement de code, aucune formule modifiée). */
import { eq, or } from 'drizzle-orm';
import { db, schema } from '../../../infrastructure/database';
import { AppError } from '../../../shared/utils/AppError';
import { counterpartsBlockedWith } from '../love.blocks';
import { isAdultForLove } from '../love.rules';

export interface LegacyFeatureRow {
  values: string[] | null;
  languages: string[] | null;
  country: string | null;
  region?: string | null;
  interests?: string[];
}

export function normalized(value: string | null | undefined): string {
  return (value ?? '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** L'ethnie n'est JAMAIS transmise au score legacy (règle G2 maintenue). */
export function toUserFeatures(row: LegacyFeatureRow) {
  return {
    id: '', values: row.values, languages: row.languages, ethnicity: null,
    country: row.country, region: row.region ?? null, interests: row.interests ?? row.values ?? [],
  };
}

export function assertAdult(birthdate: Date | null): void {
  if (!isAdultForLove(birthdate)) {
    throw AppError.forbidden('Love est réservé aux personnes majeures : renseigne ta date de naissance (18 ans minimum)', 'LOVE_ADULT_REQUIRED');
  }
}

export async function blockedIds(userId: string): Promise<string[]> {
  const rows = await db.select({ blockerId: schema.blocks.blockerId, blockedId: schema.blocks.blockedId })
    .from(schema.blocks).where(or(eq(schema.blocks.blockerId, userId), eq(schema.blocks.blockedId, userId)));
  return [...counterpartsBlockedWith(userId, rows)];
}
