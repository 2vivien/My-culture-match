import type { CountryScore, FlagKind, LeaderboardMode } from './types';

export const FLAG_VALUES: Record<FlagKind, number> = { standard: 1, flash: 3, grand: 10 };
export const STOCK_MAX = 25;
export const STOCK_PER_HOUR = 5;
export const FLASH_DURATION_MS = 15 * 60 * 1000;
export const COMBO_MIN_INTERVAL_MS = 700;

/** Jour local (AAAA-MM-JJ) d'un horodatage : la clé de réinitialisation du rythme quotidien. */
export function dayKeyOf(now: number): string {
  const d = new Date(now);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Écart exact pour dépasser le pays supérieur : supérieur − joueur + 1 (§12.3). */
export function gapToOvertake(aboveScore: number | undefined, playerScore: number): number {
  return aboveScore === undefined ? 0 : Math.max(1, aboveScore - playerScore + 1);
}

export function sortCountries(countries: CountryScore[], mode: LeaderboardMode): CountryScore[] {
  const key: 'weekly' | 'lifetime' = mode === 'weekly' ? 'weekly' : 'lifetime';
  return [...countries].sort((a, b) => b[key] - a[key]);
}

export function rankOf(countries: CountryScore[], iso: string, mode: LeaderboardMode = 'weekly'): number {
  return sortCountries(countries, mode).findIndex((c) => c.iso === iso) + 1;
}

/** Série de 4 : intervalle ≥ 700 ms sinon repart à 1 ; la 4e pose donne le bonus +2, une seule fois. */
export function nextCombo(step: number, lastPlaceAt: number, now: number): { step: number; bonus: number } {
  if (lastPlaceAt === 0 || now - lastPlaceAt >= COMBO_MIN_INTERVAL_MS) {
    const next = step + 1;
    return next >= 4 ? { step: 0, bonus: 2 } : { step: next, bonus: 0 };
  }
  return { step: 1, bonus: 0 };
}

/** Recharge +5/heure plafonnée à 25 ; avance l'échéance du nombre d'heures écoulées. */
export function rechargeStock(available: number, nextRechargeAt: number, now: number): { available: number; nextRechargeAt: number } {
  if (now < nextRechargeAt) return { available, nextRechargeAt };
  const hours = Math.floor((now - nextRechargeAt) / 3_600_000) + 1;
  return {
    available: Math.min(STOCK_MAX, available + hours * STOCK_PER_HOUR),
    nextRechargeAt: nextRechargeAt + hours * 3_600_000,
  };
}

/** Expiration Flash : retire les points temporaires des DEUX compteurs (arbitrage §22.1). */
export function expireFlash(country: CountryScore, now: number): CountryScore | null {
  if (country.flashPts <= 0 || country.flashExpiresAt > now) return null;
  return {
    ...country,
    weekly: Math.max(0, country.weekly - country.flashPts),
    lifetime: Math.max(0, country.lifetime - country.flashPts),
    flashPts: 0, flashExpiresAt: 0,
  };
}

/** Couleur solide par activité : mélange de la couleur du drapeau avec un fond désaturé selon `heat`. */
export function activityColor(hex: string, heat: number): string {
  const parse = (h: string): [number, number, number] => [
    parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16),
  ];
  const base = parse(hex); const muted = parse('#1B2A44');
  const t = 0.35 + Math.min(1, Math.max(0, heat)) * 0.65;
  const mix = base.map((v, i) => Math.round(muted[i] + (v - muted[i]) * t));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('fr-FR').replace(/\u202F/g, ' ');
}

export function flagEmoji(iso: string): string {
  return iso.toUpperCase().split('').map((ch) => String.fromCodePoint(127397 + ch.charCodeAt(0))).join('');
}
