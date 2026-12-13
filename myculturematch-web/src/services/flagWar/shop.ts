import { GRAND_HOURLY_LIMIT, SHOP_CATALOG } from './catalog';
import { gapToOvertake, sortCountries } from './engine';
import { playerRank } from './queries';
import { getInventory, playerCountry, state, tickEngine } from './store';
import type { CosmeticId, OrderResult, ShareCardData, ShopProduct } from './types';

export function getShopCatalog(): ShopProduct[] { return SHOP_CATALOG.map((p) => ({ ...p })); }

/**
 * Sérialisation des achats (#367) : la validation lit le solde/plafond/inventaire
 * AVANT l'attente simulée du paiement ; sans file, deux commandes simultanées
 * passeraient toutes les deux la validation et débiteraient deux fois.
 */
let purchaseChain: Promise<unknown> = Promise.resolve();

/** Commande mock (§14.6) : création → paiement simulé → webhook simulé → crédit unique, jamais sur la seule réponse navigateur. */
export function createOrder(productId: string): Promise<OrderResult> {
  const run = (): Promise<OrderResult> => doCreateOrder(productId);
  const result = purchaseChain.then(run, run);
  purchaseChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

async function doCreateOrder(productId: string): Promise<OrderResult> {
  tickEngine();
  const product = SHOP_CATALOG.find((p) => p.id === productId);
  if (!product) return { ok: false, status: 'refused', message: 'Produit inconnu.', inventory: getInventory() };
  if (state.inventory.walletFcfa < product.priceFcfa) {
    return { ok: false, status: 'refused', message: 'Solde FCFA insuffisant.', inventory: getInventory() };
  }
  if (product.category === 'grand' && state.inventory.grandPurchasedThisHour + product.quantity > GRAND_HOURLY_LIMIT) {
    return { ok: false, status: 'refused', message: `Plafond atteint : ${GRAND_HOURLY_LIMIT} Grands Drapeaux achetés par heure maximum.`, inventory: getInventory() };
  }
  if (product.category === 'cosmetic' && product.cosmeticId && state.inventory.ownedCosmetics.includes(product.cosmeticId)) {
    return { ok: false, status: 'refused', message: 'Cosmétique déjà possédé — tu peux l’équiper.', inventory: getInventory() };
  }
  await new Promise((resolve) => setTimeout(resolve, 650)); // prestataire + webhook simulés
  state.inventory = { ...state.inventory, walletFcfa: state.inventory.walletFcfa - product.priceFcfa };
  if (product.category === 'flash') state.inventory = { ...state.inventory, flashPacks: state.inventory.flashPacks + product.quantity };
  if (product.category === 'grand') {
    state.inventory = { ...state.inventory, grandFlags: state.inventory.grandFlags + product.quantity, grandPurchasedThisHour: state.inventory.grandPurchasedThisHour + product.quantity };
  }
  if (product.category === 'cosmetic' && product.cosmeticId) {
    state.inventory = {
      ...state.inventory, ownedCosmetics: [...state.inventory.ownedCosmetics, product.cosmeticId],
      equippedCosmetics: { ...state.inventory.equippedCosmetics, [product.cosmeticId]: true },
    };
  }
  return { ok: true, status: 'credited', message: `${product.label} crédité après confirmation du paiement.`, inventory: getInventory() };
}

export function equipCosmetic(cosmeticId: CosmeticId, equipped: boolean): { ok: boolean; message: string } {
  if (!state.inventory.ownedCosmetics.includes(cosmeticId)) return { ok: false, message: 'Cosmétique non possédé.' };
  state.inventory = { ...state.inventory, equippedCosmetics: { ...state.inventory.equippedCosmetics, [cosmeticId]: equipped } };
  return { ok: true, message: equipped ? 'Effet équipé sur ton pays (0 point).' : 'Effet désactivé.' };
}

export function getShareCard(): ShareCardData {
  tickEngine();
  const sorted = sortCountries(state.countries, 'weekly');
  const rank = playerRank('weekly');
  const above = rank > 1 ? sorted[rank - 2] : undefined;
  const country = playerCountry();
  return {
    iso: country.iso, countryName: country.name, rank, weeklyScore: country.weekly,
    sessionContribution: state.sessionContribution,
    gap: gapToOvertake(above?.weekly, country.weekly), aboveName: above?.name ?? null,
    cupName: state.cup.name,
  };
}
