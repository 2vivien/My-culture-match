/**
 * Astrologie calculée (thème natal + synastrie) — pur, déterministe, sans dépendance.
 * Nature/culturel uniquement (docs/love-algorithm/07) : jamais un filtre, jamais dans les
 * hard preferences ; au plus 3 % du score scientifique si les deux personnes ont activé
 * l'opt-in (calculé dans love.reciprocity). Longitude écliptique géocentrique :
 * Soleil (formule NOAA), Lune (série basse précision), planètes (éléments képlériens JPL).
 */
import { ASTRO_ASPECTS, ASTRO_SYN_W } from './love.config';
import { safe01 } from './love.math';

export const ZODIAC = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const;
export type ZodiacSign = (typeof ZODIAC)[number];
export type AstroPlanet = 'sun' | 'moon' | 'mercury' | 'venus' | 'mars' | 'jupiter' | 'saturn';

export interface PlanetPosition { longitude: number; sign: ZodiacSign }
export interface AstrologyChart {
  planets: Record<AstroPlanet, PlanetPosition>;
  ascendant: PlanetPosition | null; // null sans heure + lieu de naissance
  houses: number[] | null; // 12 pointes en degrés, cusp 1 = ascendant ; null idem
  hasTimePlace: boolean;
}

const RAD = Math.PI / 180;
const norm360 = (deg: number): number => ((deg % 360) + 360) % 360;
const sin = (deg: number): number => Math.sin(deg * RAD);

export function signOf(longitude: number): ZodiacSign {
  return ZODIAC[Math.floor(norm360(longitude) / 30)]!;
}

/** Jour julien (UTC) et jours écoulés depuis J2000 (1er janv. 2000, 12 h TT ≈ UTC). */
function julianDay(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

function sunLongitude(d: number): number {
  const t = d / 36525;
  const mRad = (357.52911 + 0.98560028 * d) * RAD;
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * sin(357.52911 + 0.98560028 * d)
    + (0.019993 - 0.000101 * t) * Math.sin(2 * mRad) + 0.000289 * Math.sin(3 * mRad);
  const l0 = 280.46646 + 0.98564736 * d;
  return norm360(l0 + c - 0.00569 - 0.00478 * sin(125.04 - 1934.136 * t));
}

function sunDistance(d: number): number {
  const mRad = (357.52911 + 0.98560028 * d) * RAD;
  return 1.00014 - 0.01671 * Math.cos(mRad) - 0.00014 * Math.cos(2 * mRad);
}

/** Lune : L', M', D, F — précision ~0,3° (suffisante pour le signe). */
function moonLongitude(d: number): number {
  const lp = 218.3165 + 13.176396 * d;
  const mp = 134.9634 + 13.064993 * d;
  return norm360(lp + 6.289 * sin(mp));
}

interface KeplerElements { a: number; e: number; inc: number; l: number; varpi: number; omega: number }
type RawElements = [number, number, number, number, number, number, number, number, number, number, number, number];
/** JPL (a, ȧ, e, ė, I, İ, L, L̇, ϖ, ϖ̇, Ω, Ω̇) — valables 1800–2050. */
const PLANETS: Record<Exclude<AstroPlanet, 'sun' | 'moon'>, RawElements> = {
  mercury: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081],
  venus: [0.72333566, 0.00000390, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418],
  mars: [1.52371034, 0.00001847, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343],
  jupiter: [5.20288700, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106],
  saturn: [9.53667594, -0.00125060, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794],
};

function kepler(elements: KeplerElements): { x: number; y: number; z: number } {
  const { a, e, inc, l, varpi, omega } = elements;
  const w = varpi - omega;
  let m = norm360(l - varpi) * RAD;
  if (m > Math.PI) m -= 2 * Math.PI;
  let ea = m + e * Math.sin(m);
  for (let i = 0; i < 8; i++) ea -= (ea - e * Math.sin(ea) - m) / (1 - e * Math.cos(ea));
  const xp = a * (Math.cos(ea) - e);
  const yp = a * Math.sqrt(1 - e * e) * Math.sin(ea);
  const cw = Math.cos(w * RAD), sw = Math.sin(w * RAD);
  const co = Math.cos(omega * RAD), so = Math.sin(omega * RAD);
  const ci = Math.cos(inc * RAD), si = Math.sin(inc * RAD);
  return {
    x: (cw * co - sw * so * ci) * xp + (-sw * co - cw * so * ci) * yp,
    y: (cw * so + sw * co * ci) * xp + (-sw * so + cw * co * ci) * yp,
    z: (sw * si) * xp + (cw * si) * yp,
  };
}

function planetLongitude(name: Exclude<AstroPlanet, 'sun' | 'moon'>, d: number): number {
  const t = d / 36525;
  const r = PLANETS[name];
  const elements: KeplerElements = {
    a: r[0]! + r[1]! * t, e: r[2]! + r[3]! * t, inc: r[4]! + r[5]! * t,
    l: r[6]! + r[7]! * t, varpi: r[8]! + r[9]! * t, omega: r[10]! + r[11]! * t,
  };
  const p = kepler(elements);
  const sunLon = sunLongitude(d) * RAD;
  const rSun = sunDistance(d);
  const sx = -rSun * Math.cos(sunLon);
  const sy = -rSun * Math.sin(sunLon);
  return norm360(Math.atan2(p.y - sy, p.x - sx) / RAD);
}

/** Temps sidéral local (degrés) à l'instant UTC et longitude donnée. */
function localSidereal(date: Date, lonDeg: number): number {
  const gmst = 280.46061837 + 360.98564736629 * (julianDay(date) - 2451545.0);
  return norm360(gmst + lonDeg);
}

const EPSILON = 23.4393;

function ascendantLongitude(ramc: number, latDeg: number): number | null {
  if (!Number.isFinite(ramc) || !Number.isFinite(latDeg) || Math.abs(latDeg) >= 89) return null;
  const y = Math.cos(ramc * RAD);
  const x = -(Math.sin(ramc * RAD) * Math.cos(EPSILON * RAD) + Math.tan(latDeg * RAD) * Math.sin(EPSILON * RAD));
  return norm360(Math.atan2(y, x) / RAD);
}

/** Maisons Placidus par itération (point fixe sur la déclinaison) ; repli Equal si singulier. */
function houseCusps(ramc: number, latDeg: number, asc: number): number[] | null {
  const tanPhi = Math.tan(latDeg * RAD);
  const declOf = (lon: number): number => Math.asin(Math.sin(lon * RAD) * Math.sin(EPSILON * RAD)) / RAD;
  const lonOfRa = (ra: number): number => Math.atan2(Math.sin(ra * RAD), Math.cos(ra * RAD) * Math.cos(EPSILON * RAD)) / RAD;
  const mc = lonOfRa(ramc);
  const ic = norm360(mc + 180);
  const dsc = norm360(asc + 180);
  const solve = (target: (semiArc: number) => number, guess: number): number | null => {
    let lon = guess;
    for (let i = 0; i < 40; i++) {
      const k = -tanPhi * Math.tan(declOf(lon) * RAD);
      if (!Number.isFinite(k) || Math.abs(k) >= 1) return null;
      const ha = target(Math.acos(k) / RAD); // angle horaire cible (négatif = avant culmination)
      lon = norm360(lonOfRa(ramc - ha));
    }
    return lon;
  };
  const h11 = solve((sa) => -(2 / 3) * sa, norm360(mc + 30));
  const h12 = solve((sa) => -(1 / 3) * sa, norm360(asc - 30));
  const opp = (n: number): number => norm360(n + 180);
  const h2 = solve((sa) => -(sa + (1 / 3) * (180 - sa)), norm360(asc + 30));
  const h3 = solve((sa) => -(sa + (2 / 3) * (180 - sa)), norm360(ic - 30));
  if (h11 === null || h12 === null || h2 === null || h3 === null) return null;
  // Ordre des pointes 1→12 : ASC, 2, 3, IC, 5(opp.11), 6(opp.12), DSC, 8(opp.2), 9(opp.3), MC, 11, 12.
  return [asc, h2, h3, ic, opp(h11), opp(h12), dsc, opp(h2), opp(h3), mc, h11, h12].map(norm360);
}

/**
 * Thème natal. `birthUtc` = instant de naissance en UTC (date + heure si connues).
 * Sans heure/lieu : signes planétaires seuls (ascendant/maisons null) — le thème reste
 * exploitable en synastrie solaire/lunaire/planétaire, jamais inventé.
 */
export function natalChart(birthUtc: Date, latitude?: number | null, longitude?: number | null): AstrologyChart | null {
  if (!Number.isFinite(birthUtc.getTime())) return null;
  const d = julianDay(birthUtc) - 2451545.0;
  const lonOf = (value: number): PlanetPosition => ({ longitude: norm360(value), sign: signOf(value) });
  const planets: Record<AstroPlanet, PlanetPosition> = {
    sun: lonOf(sunLongitude(d)),
    moon: lonOf(moonLongitude(d)),
    mercury: lonOf(planetLongitude('mercury', d)),
    venus: lonOf(planetLongitude('venus', d)),
    mars: lonOf(planetLongitude('mars', d)),
    jupiter: lonOf(planetLongitude('jupiter', d)),
    saturn: lonOf(planetLongitude('saturn', d)),
  };
  const hasPlace = latitude != null && longitude != null && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) < 89;
  if (!hasPlace) return { planets, ascendant: null, houses: null, hasTimePlace: false };
  const ramc = localSidereal(birthUtc, longitude!);
  const ascLon = ascendantLongitude(ramc, latitude!);
  if (ascLon === null) return { planets, ascendant: null, houses: null, hasTimePlace: false };
  const houses = houseCusps(ramc, latitude!, ascLon) ?? defaultEqualHouses(ascLon);
  return { planets, ascendant: { longitude: ascLon, sign: signOf(ascLon) }, houses, hasTimePlace: true };
}

function defaultEqualHouses(asc: number): number[] {
  return Array.from({ length: 12 }, (_, i) => norm360(asc + i * 30));
}

/** Harmonie d'un angle entre deux longitudes : trigone/sextile/conjonction doux, carré/opposition tendus. */
export function aspectHarmony(aLon: number, bLon: number): number {
  let sep = Math.abs(norm360(aLon - bLon));
  if (sep > 180) sep = 360 - sep;
  let best = 0.45; // neutre hors aspect
  for (const asp of ASTRO_ASPECTS) {
    const off = Math.abs(sep - asp.angle) / asp.orb;
    if (off <= 1) best = Math.max(best, asp.harmony * (1 - 0.35 * off));
  }
  return safe01(best) ?? 0.45;
}

const ANGULAR_HOUSES = new Set([1, 4, 5, 7, 10]); // angulaires + harmonieuses (1-based)
function houseOf(longitude: number, houses: number[]): number {
  for (let i = 11; i >= 0; i--) {
    const start = houses[i]!;
    const next = houses[(i + 1) % 12]!;
    let span = norm360(next - start);
    if (span === 0) span = 360;
    if (norm360(longitude - start) < span) return i + 1;
  }
  return 1;
}

export interface Synastry { score: number; label: string }

export function astroLabel(score: number): string {
  if (score >= 0.75) return 'forte';
  if (score >= 0.6) return 'harmonieuse';
  if (score >= 0.45) return 'nuancée';
  return 'tendue';
}

/**
 * Synastrie symétrique ∈ [0,1] (poids ASTRO_SYN_W, renormalisés sur les groupes disponibles).
 * Groupes : Soleil–Lune, Vénus–Mars, Soleil–Soleil, Lune–Lune, Mercure (communication),
 * Vénus–Vénus, Mars–Mars, Jupiter/Saturne (expansion/structure), recouvrements de maisons
 * (si les deux thèmes ont ascendant), moyenne des aspects inter-planètes.
 */
export function synastry(a: AstrologyChart, b: AstrologyChart): Synastry {
  const pair = (x: AstroPlanet, y: AstroPlanet): number => aspectHarmony(a.planets[x].longitude, b.planets[y].longitude);
  const groups: Array<[keyof typeof ASTRO_SYN_W, number | null]> = [
    ['sunMoon', (pair('sun', 'moon') + pair('moon', 'sun')) / 2],
    ['venusMars', (pair('venus', 'mars') + pair('mars', 'venus')) / 2],
    ['sunSun', pair('sun', 'sun')],
    ['moonMoon', pair('moon', 'moon')],
    ['mercury', pair('mercury', 'mercury')],
    ['venusVenus', pair('venus', 'venus')],
    ['marsMars', pair('mars', 'mars')],
    ['jupiterSaturn', (pair('jupiter', 'jupiter') + pair('jupiter', 'saturn') + pair('saturn', 'jupiter') + pair('saturn', 'saturn')) / 4],
    ['houses', houseOverlay(a, b)],
    ['aspects', allAspects(a, b)],
  ];
  let num = 0;
  let den = 0;
  for (const [key, value] of groups) {
    if (value === null || !Number.isFinite(value)) continue;
    num += ASTRO_SYN_W[key] * value;
    den += ASTRO_SYN_W[key];
  }
  const score = den > 0 ? (safe01(num / den) ?? 0.45) : 0.45;
  return { score, label: astroLabel(score) };
}

function allAspects(a: AstrologyChart, b: AstrologyChart): number | null {
  const names = Object.keys(a.planets) as AstroPlanet[];
  let sum = 0;
  let n = 0;
  for (const x of names) for (const y of names) { sum += aspectHarmony(a.planets[x].longitude, b.planets[y].longitude); n++; }
  return n > 0 ? sum / n : null;
}

function houseOverlay(a: AstrologyChart, b: AstrologyChart): number | null {
  if (!a.houses || !b.houses) return null;
  const inner: AstroPlanet[] = ['sun', 'moon', 'mercury', 'venus', 'mars'];
  const hits = (houses: number[], chart: AstrologyChart): number =>
    inner.filter((p) => ANGULAR_HOUSES.has(houseOf(chart.planets[p].longitude, houses))).length;
  const total = hits(b.houses, a) + hits(a.houses, b);
  // 0 recouvrement → 0,40 ; 10 → 0,80 (linéaire, borné).
  return safe01(0.4 + 0.04 * total);
}
