import { FLAG_VALUES, FLASH_DURATION_MS, nextCombo } from './engine';
import { playerCountry, state, tickEngine } from './store';
import type { FlagKind, PlaceResult } from './types';

/** Idempotence mock (§20.2) : même requestId ⇒ même résultat, jamais de double crédit. */
const processedRequests = new Map<string, PlaceResult>();

function refused(kind: FlagKind, message: string): PlaceResult {
  return {
    ok: false, message, actionId: '', kind, points: 0, comboBonus: 0,
    comboStep: state.comboStep, sessionContribution: state.sessionContribution,
    stock: state.stock.available, flashPacks: state.inventory.flashPacks, grandFlags: state.inventory.grandFlags,
  };
}

/** Pose de drapeau — validation simulée côté « serveur » mock : aucun gain annoncé avant son retour (§18). */
export function placeFlag(kind: FlagKind, requestId: string): PlaceResult {
  tickEngine();
  const previous = processedRequests.get(requestId);
  if (previous) return { ...previous };
  const now = Date.now();
  if (kind === 'standard' && state.stock.available <= 0) return refused(kind, 'Stock épuisé — attends la recharge horaire.');
  if (kind === 'flash' && state.inventory.flashPacks <= 0) return refused(kind, 'Aucun pack Flash — ouvre la boutique.');
  if (kind === 'grand' && state.inventory.grandFlags <= 0) return refused(kind, 'Aucun Grand Drapeau — ouvre la boutique.');

  const points = FLAG_VALUES[kind];
  const country = playerCountry();
  const combo = nextCombo(state.comboStep, state.lastPlaceAt, now);
  state.comboStep = combo.step; state.lastPlaceAt = now;
  if (kind === 'standard') state.stock = { ...state.stock, available: state.stock.available - 1 };
  if (kind === 'flash') state.inventory = { ...state.inventory, flashPacks: state.inventory.flashPacks - 1 };
  if (kind === 'grand') state.inventory = { ...state.inventory, grandFlags: state.inventory.grandFlags - 1 };

  const flashPts = country.flashPts + (kind === 'flash' ? points : 0);
  // Toute pose sur un pays Flash actif (ou une pose Flash) repousse l'expiration à 15 min depuis cette pose.
  const extendsFlash = country.flashPts > 0 || kind === 'flash';
  state.countries = state.countries.map((c) => (c.iso === country.iso ? {
    ...c,
    weekly: c.weekly + points + combo.bonus, lifetime: c.lifetime + points + combo.bonus,
    flashPts, flashExpiresAt: extendsFlash ? now + FLASH_DURATION_MS : c.flashExpiresAt,
    heat: Math.min(1, c.heat + 0.08),
  } : c));
  state.sessionContribution += points + combo.bonus;
  state.cupContribution += points + combo.bonus;
  const hour = new Date(now).getHours();
  if (!state.daily.distinctHours.includes(hour)) {
    state.daily = { ...state.daily, distinctHours: [...state.daily.distinctHours, hour].sort((a, b) => a - b) };
  }
  state.liveFeed = [{ iso: country.iso, name: country.name, delta: points + combo.bonus, kind, comboBonus: combo.bonus }, ...state.liveFeed].slice(0, 14);

  const result: PlaceResult = {
    ok: true, actionId: requestId, kind, points, comboBonus: combo.bonus, comboStep: combo.step,
    sessionContribution: state.sessionContribution, stock: state.stock.available,
    flashPacks: state.inventory.flashPacks, grandFlags: state.inventory.grandFlags,
    message: combo.bonus > 0 ? `Série de 4 : +${points} et bonus +2 !` : `+${points} drapeau(x) ajouté(s) à ${country.name}.`,
  };
  processedRequests.set(requestId, result);
  return { ...result };
}
