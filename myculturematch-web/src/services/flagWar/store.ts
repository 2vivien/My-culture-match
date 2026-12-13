import { COUNTRY_SEEDS } from './countries';
import { dayKeyOf, expireFlash, rechargeStock } from './engine';
import type {
  CountryScore, Cup, CupResult, DailyState, Inventory,
  LiveFeedItem, PlayerMe, StockState, WorldSnapshot,
} from './types';

export interface MockState {
  countries: CountryScore[]; me: PlayerMe; stock: StockState; daily: DailyState;
  inventory: Inventory; cup: Cup; cupHistory: CupResult[]; liveFeed: LiveFeedItem[];
  comboStep: number; lastPlaceAt: number; sessionContribution: number; cupContribution: number;
}

const DAY_MS = 86_400_000;
const now0 = Date.now();

export const state: MockState = {
  countries: COUNTRY_SEEDS.map((s) => ({ ...s, flashExpiresAt: s.flashInMin > 0 ? now0 + s.flashInMin * 60000 : 0 })),
  me: {
    id: 'player-es-001', displayName: 'Joueur Espagne', countryIso: 'ES', initialCountryIso: 'ES',
    season: 'Saison 4', seasonChangeUsed: false, lockedUntil: now0 + 20 * DAY_MS,
    countryHistory: [{ iso: 'ES', at: now0 - 12 * DAY_MS }],
  },
  stock: { available: 18, max: 25, nextRechargeAt: now0 + (42 * 60 + 10) * 1000 },
  daily: { distinctHours: [8, 10, 15], chestClaimed: false, dayKey: dayKeyOf(now0) },
  inventory: {
    flashPacks: 3, grandFlags: 1, grandPurchasedThisHour: 1, grandHourWindowStartedAt: now0,
    walletFcfa: 5000, ownedCosmetics: ['golden_mast'],
    equippedCosmetics: { golden_mast: true, shockwave: false, sparks: false },
  },
  cup: { id: 50, name: 'Coupe #50', startedAt: now0 - 4 * DAY_MS, endsAt: now0 + (2 * DAY_MS + 14 * 3_600_000) },
  cupHistory: [
    { cupId: 49, name: 'Coupe #49', endedAt: now0 - 4 * DAY_MS, playerRank: 11, playerWeekly: 2600, playerContribution: 38, podium: [{ iso: 'MA', name: 'Maroc', weekly: 46100 }, { iso: 'CA', name: 'Canada', weekly: 45500 }, { iso: 'FR', name: 'France', weekly: 44800 }] },
    { cupId: 48, name: 'Coupe #48', endedAt: now0 - 11 * DAY_MS, playerRank: 9, playerWeekly: 3120, playerContribution: 52, podium: [{ iso: 'CA', name: 'Canada', weekly: 47000 }, { iso: 'BR', name: 'Brésil', weekly: 44200 }, { iso: 'SN', name: 'Sénégal', weekly: 43100 }] },
  ],
  liveFeed: [
    { iso: 'SN', name: 'Sénégal', delta: 10, kind: 'grand', comboBonus: 0 },
    { iso: 'ES', name: 'Espagne', delta: 3, kind: 'flash', comboBonus: 0 },
    { iso: 'BJ', name: 'Bénin', delta: 1, kind: 'standard', comboBonus: 0 },
    { iso: 'FR', name: 'France', delta: 10, kind: 'grand', comboBonus: 0 },
  ],
  comboStep: 0, lastPlaceAt: 0, sessionContribution: 14, cupContribution: 14,
};

/** Tick moteur mock : recharge stock (§6), expiration Flash des deux compteurs, fenêtre d'achat horaire. */
export function tickEngine(now: number = Date.now()): void {
  const recharged = rechargeStock(state.stock.available, state.stock.nextRechargeAt, now);
  state.stock = { ...state.stock, ...recharged };
  state.countries = state.countries.map((c) => expireFlash(c, now) ?? c);
  // Nouveau jour : le rythme quotidien repart de zéro (heures distinctes et coffre, §8/§366).
  const today = dayKeyOf(now);
  if (state.daily.dayKey !== today) {
    state.daily = { distinctHours: [], chestClaimed: false, dayKey: today };
  }
  if (now - state.inventory.grandHourWindowStartedAt >= 3_600_000) {
    state.inventory = { ...state.inventory, grandPurchasedThisHour: 0, grandHourWindowStartedAt: now };
  }
}

export function playerCountry(): CountryScore {
  return state.countries.find((c) => c.iso === state.me.countryIso) ?? state.countries[0];
}
export function getMe(): PlayerMe { return { ...state.me, countryHistory: [...state.me.countryHistory] }; }
export function getStock(): StockState { tickEngine(); return { ...state.stock }; }
export function getDaily(): DailyState { tickEngine(); return { ...state.daily, distinctHours: [...state.daily.distinctHours] }; }
export function getInventory(): Inventory {
  tickEngine();
  return { ...state.inventory, ownedCosmetics: [...state.inventory.ownedCosmetics], equippedCosmetics: { ...state.inventory.equippedCosmetics } };
}
export function getWorldSnapshot(): WorldSnapshot {
  tickEngine();
  return { countries: state.countries.map((c) => ({ ...c })), generatedAt: Date.now(), liveFeed: [...state.liveFeed] };
}
export function getCurrentCup(): Cup { return { ...state.cup }; }
export function getCupHistory(): CupResult[] { return state.cupHistory.map((c) => ({ ...c, podium: [...c.podium] })); }
