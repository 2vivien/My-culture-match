/** Explications whitelistées (08§121-131) : jamais d'inférence sensible, jamais de privé. */
import { EXPLAIN_THRESHOLDS, MAX_REASONS } from './love.config';
import type { Components } from './love.types';

interface ReasonRule {
  key: keyof typeof EXPLAIN_THRESHOLDS;
  weight: number;
  text: string;
}

/** Ordre déterministe par poids décroissant de la grille W10. */
const RULES: ReasonRule[] = [
  { key: 'values', weight: 0.22, text: 'Valeurs compatibles' },
  { key: 'goal', weight: 0.14, text: 'Objectif relationnel proche' },
  { key: 'interests', weight: 0.08, text: 'Intérêts communs' },
  { key: 'language', weight: 0.06, text: 'Langues compatibles' },
  // Raison générique seule : jamais le détail (ethnie, village, pays, situation) qui la fonde.
  { key: 'context', weight: 0.06, text: 'Contexte culturel proche' },
  { key: 'distance', weight: 0.04, text: 'Distance compatible' },
];

export function buildReasons(components: Components): string[] {
  const reasons: Array<{ text: string; weight: number }> = [];
  for (const rule of RULES) {
    const value = components[rule.key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= EXPLAIN_THRESHOLDS[rule.key]) {
      reasons.push({ text: rule.text, weight: rule.weight });
    }
  }
  reasons.sort((a, b) => b.weight - a.weight || a.text.localeCompare(b.text));
  return reasons.slice(0, MAX_REASONS).map((r) => r.text);
}
