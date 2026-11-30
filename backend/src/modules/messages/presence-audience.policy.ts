/** Plafond de destinataires d'un changement de présence (une personne avec plus de conversations reste bornée). */
export const PRESENCE_AUDIENCE_LIMIT = 500;

/**
 * Qui a le droit d'apprendre qu'une personne se connecte ou se déconnecte : uniquement ses interlocuteurs
 * (personnes avec qui elle partage une conversation), jamais elle-même ni une personne bloquée dans un sens
 * ou dans l'autre. Fonction pure, testable sans base.
 */
export function filterPresenceAudience(userId: string, partnerIds: Iterable<string>, blockedIds: ReadonlySet<string>): string[] {
  const audience = new Set<string>();
  for (const id of partnerIds) {
    if (id && id !== userId && !blockedIds.has(id)) audience.add(id);
  }
  return [...audience].slice(0, PRESENCE_AUDIENCE_LIMIT);
}
