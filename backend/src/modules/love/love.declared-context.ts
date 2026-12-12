/**
 * Contexte culturel déclaré (origine, résidence, situation) : lectures
 * internes souples de la composante culture. Égalité stricte sur valeurs déjà
 * normalisées par la projection ; jamais un filtre, jamais une raison détaillée.
 * La résidence vient de l'IP (jamais déclarée à la main) : source `ip` exigée
 * des deux côtés. Une ancienne valeur `user` subsistant en DB est ignorée
 * ici — elle sera écrasée au prochain login IP réussi.
 */
import { LANG_NO_SHARE, RESIDENCE_PROXIMITY, SITUATION_CROSS } from './love.config';
import { safe01 } from './love.math';
import type { LoveDeclaredContext } from './love.types';

function eqOrNeutral(a?: string | null, b?: string | null): number | null {
  if (!a || !b) return null;
  return a === b ? 1 : LANG_NO_SHARE;
}

function mean(parts: readonly number[]): number | null {
  return parts.length ? safe01(parts.reduce((s, v) => s + v, 0) / parts.length) : null;
}

export function originScore(a?: LoveDeclaredContext | null, b?: LoveDeclaredContext | null): number | null {
  const parts = [eqOrNeutral(a?.ethnicity, b?.ethnicity), eqOrNeutral(a?.region, b?.region), eqOrNeutral(a?.village, b?.village)]
    .filter((v): v is number => v !== null);
  return mean(parts);
}

export function residenceScore(a?: LoveDeclaredContext | null, b?: LoveDeclaredContext | null): number | null {
  if (a?.residenceSource !== 'ip' || b?.residenceSource !== 'ip') return null;
  const same = (x?: string | null, y?: string | null): boolean => !!x && x === y;
  const bothCountries = !!a.residenceCountry && !!b.residenceCountry;
  if (a.residenceCity && b.residenceCity && a.residenceCity === b.residenceCity) {
    if (!a.residenceCountry && !b.residenceCountry) return RESIDENCE_PROXIMITY.city;
    return bothCountries
      ? (same(a.residenceCountry, b.residenceCountry) ? RESIDENCE_PROXIMITY.city : RESIDENCE_PROXIMITY.differentCountry)
      : RESIDENCE_PROXIMITY.cityNoCountry;
  }
  if (same(a.residenceRegion, b.residenceRegion) && same(a.residenceCountry, b.residenceCountry)) return RESIDENCE_PROXIMITY.region;
  if (bothCountries) return same(a.residenceCountry, b.residenceCountry) ? RESIDENCE_PROXIMITY.country : RESIDENCE_PROXIMITY.differentCountry;
  return null;
}

const SITUATION_AVAILABLE = new Set(['celibataire', 'separe', 'divorce', 'veuf']);
const SITUATION_ENGAGED = new Set(['en_couple', 'fiance', 'marie', 'union_civile', 'concubinage', 'union_libre']);

export function situationScore(a?: LoveDeclaredContext | null, b?: LoveDeclaredContext | null): number | null {
  const group = (s?: string | null): 'available' | 'engaged' | null =>
    s && SITUATION_AVAILABLE.has(s) ? 'available' : s && SITUATION_ENGAGED.has(s) ? 'engaged' : null;
  const ga = group(a?.situation);
  const gb = group(b?.situation);
  if (!ga || !gb) return null;
  return ga === gb ? 1 : SITUATION_CROSS;
}

/** Lecture agrégée : moyenne des lectures disponibles (origine, résidence IP, situation). */
export function declaredContextScore(a?: LoveDeclaredContext | null, b?: LoveDeclaredContext | null): number | null {
  const parts = [originScore(a, b), residenceScore(a, b), situationScore(a, b)]
    .filter((v): v is number => v !== null);
  return mean(parts);
}
