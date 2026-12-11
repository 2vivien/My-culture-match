/**
 * Mots-clés de la demande → signaux lifestyle du profil (#336).
 * Mapping fermé et explicable vers le vocabulaire contrôlé du questionnaire : aucun fuzzy,
 * aucun plongement. Les mots-clés sensibles ont déjà été retirés en amont
 * (`stripSensitiveKeywords` dans `parseLoveQuery`/`validateCriteria`) ; ceux hors mapping
 * sont ignorés plutôt qu'interprétés.
 */
const KEYWORD_TO_LIFESTYLE: Readonly<Record<string, string>> = {
  voyage: 'travel',
  voyager: 'travel',
  culture: 'culture',
  musique: 'music',
  sport: 'sport',
  lecture: 'reading',
  cuisine: 'cooking',
  famille: 'family',
};

/** Normalise comme le reste du moteur : minuscules, sans accents, espaces fermés. */
function normalizeKeyword(value: string): string {
  return value.toLocaleLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/**
 * Traduit les mots-clés validés en signaux lifestyle, dédupliqués dans l'ordre d'entrée.
 * Ignorés volontairement : `ouvert/ouverte` (déjà portés par relationshipGoal='open'),
 * `spirituel` (catégorie sensible), `aventure` (valeur, pas un signal lifestyle).
 */
export function mapKeywordsToLifestyle(keywords: readonly string[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of keywords ?? []) {
    const signal = KEYWORD_TO_LIFESTYLE[normalizeKeyword(raw)];
    if (signal && !seen.has(signal)) {
      seen.add(signal);
      out.push(signal);
    }
  }
  return out;
}
