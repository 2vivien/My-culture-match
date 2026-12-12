import { useCallback, useState } from 'react';
import {
  changeCountry as changeCountryMock, claimDailyChest, createOrder, equipCosmetic,
  placeFlag, startNewCup as startNewCupMock,
} from '@/src/services/flagWar';
import type { CosmeticId, FlagKind } from '@/src/services/flagWar';
import type { FlagWarState } from './useFlagWarState';

export function useFlagWarActions(game: FlagWarState) {
  const [placing, setPlacing] = useState<FlagKind | null>(null);
  const { me, networkDown, refresh, showToast, addEffect } = game;

  const place = useCallback(async (kind: FlagKind) => {
    if (networkDown) { showToast('Reconnexion en cours — action non envoyée.', 'error'); return; }
    setPlacing(kind);
    await new Promise((r) => setTimeout(r, 140)); // validation moteur avant tout gain annoncé
    const result = placeFlag(kind, crypto.randomUUID());
    setPlacing(null);
    showToast(result.message, result.ok ? (result.comboBonus ? 'gold' : 'success') : 'error');
    if (result.ok && me) {
      game.setComboStep(result.comboStep);
      game.setSessionContribution(result.sessionContribution);
      addEffect({ iso: me.countryIso, kind, delta: result.points, comboBonus: result.comboBonus });
    }
    refresh();
  }, [addEffect, game, me, networkDown, refresh, showToast]);

  const buy = useCallback(async (productId: string) => {
    if (networkDown) { showToast('Connexion perdue — achat interrompu, aucun crédit.', 'error'); return; }
    showToast('Paiement en attente de confirmation…', 'info');
    const result = await createOrder(productId);
    showToast(result.message, result.ok ? 'success' : 'error');
    refresh();
  }, [networkDown, refresh, showToast]);

  const toggleCosmetic = useCallback((id: CosmeticId, equipped: boolean) => {
    const r = equipCosmetic(id, equipped);
    showToast(r.message, r.ok ? 'success' : 'error'); refresh();
  }, [refresh, showToast]);

  const claimChest = useCallback(() => {
    const r = claimDailyChest();
    showToast(r.message, r.ok ? 'gold' : 'info'); refresh();
  }, [refresh, showToast]);

  const applyCountryChange = useCallback((iso: string) => {
    const r = changeCountryMock(iso);
    showToast(r.message, r.ok ? 'gold' : 'error');
    if (r.ok) game.setSessionContribution(0);
    refresh(); return r.ok;
  }, [game, refresh, showToast]);

  const startNewCup = useCallback(() => {
    const result = startNewCupMock();
    game.setSessionContribution(0); game.setComboStep(0); refresh();
    return result;
  }, [game, refresh]);

  return { placing, place, buy, toggleCosmetic, claimChest, applyCountryChange, startNewCup };
}
