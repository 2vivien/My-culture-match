import { getDaily, getStock, state, tickEngine } from './store';
import type { ChestResult } from './types';

/** Changement exceptionnel unique, confirmation explicite côté UI. Anciens points non transférés (§3). */
export function changeCountry(newIso: string): { ok: boolean; message: string } {
  tickEngine();
  if (state.me.seasonChangeUsed) return { ok: false, message: 'Changement exceptionnel déjà utilisé pour cette saison.' };
  if (newIso === state.me.countryIso) return { ok: false, message: 'C’est déjà ton pays.' };
  if (!state.countries.some((c) => c.iso === newIso)) return { ok: false, message: 'Pays inconnu.' };
  state.me = {
    ...state.me, countryIso: newIso, seasonChangeUsed: true,
    countryHistory: [...state.me.countryHistory, { iso: newIso, at: Date.now() }],
  };
  state.sessionContribution = 0;
  return { ok: true, message: 'Pays mis à jour et verrouillé pour le reste de la saison. Tes anciens points restent sur ton ancien pays.' };
}

/** Rythme quotidien : vérifie les heures de jeu distinctes, puis coffre +5/+1 une fois par jour (§8).
 *  Le clic coffre n'enregistre jamais d'heure : seules les poses (actions.ts) valident une heure distincte. */
export function claimDailyChest(): ChestResult {
  tickEngine();
  const fail = (message: string): ChestResult => ({
    ok: false, message, daily: getDaily(), stock: getStock(), flashPacks: state.inventory.flashPacks,
  });
  if (state.daily.chestClaimed) return fail('Coffre du jour déjà récupéré — reviens demain.');
  const distinct = state.daily.distinctHours.length;
  if (distinct < 4) {
    const remaining = 4 - distinct;
    return fail(`Coffre pas encore prêt : ${distinct}/4 heures distinctes (${remaining} restante${remaining > 1 ? 's' : ''}) — pose des drapeaux dans de nouvelles heures pour le débloquer.`);
  }
  state.daily = { ...state.daily, chestClaimed: true };
  state.stock = { ...state.stock, available: Math.min(state.stock.max, state.stock.available + 5) };
  state.inventory = { ...state.inventory, flashPacks: state.inventory.flashPacks + 1 };
  return {
    ok: true, message: 'Coffre ouvert : +5 drapeaux standards et +1 pack Flash.',
    daily: getDaily(), stock: getStock(), flashPacks: state.inventory.flashPacks,
  };
}
