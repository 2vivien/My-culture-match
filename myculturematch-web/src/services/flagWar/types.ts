export type FlagKind = 'standard' | 'flash' | 'grand';
export type LeaderboardMode = 'weekly' | 'lifetime';
export type SidebarTab = 'global' | 'regional' | 'rivals';
export type CosmeticId = 'golden_mast' | 'shockwave' | 'sparks';
export type Trend = 'up' | 'down' | 'flat';

export interface CountryScore {
  iso: string; numeric: string; name: string; region: string; color: string;
  lat: number; lon: number; weekly: number; lifetime: number; trend: Trend;
  heat: number; flashPts: number; flashExpiresAt: number;
}

export interface PlayerMe {
  id: string; displayName: string; countryIso: string; initialCountryIso: string;
  season: string; seasonChangeUsed: boolean; lockedUntil: number;
  countryHistory: { iso: string; at: number }[];
}

export interface StockState { available: number; max: number; nextRechargeAt: number; }
export interface DailyState { distinctHours: number[]; chestClaimed: boolean; dayKey: string; }

export interface Inventory {
  flashPacks: number; grandFlags: number; grandPurchasedThisHour: number;
  grandHourWindowStartedAt: number; walletFcfa: number;
  ownedCosmetics: CosmeticId[]; equippedCosmetics: Record<CosmeticId, boolean>;
}

export interface Cup { id: number; name: string; startedAt: number; endsAt: number; }
export interface CupResult {
  cupId: number; name: string; endedAt: number;
  podium: { iso: string; name: string; weekly: number }[];
  playerRank: number; playerWeekly: number; playerContribution: number;
}

export interface LiveFeedItem { iso: string; name: string; delta: number; kind: FlagKind; comboBonus: number; }
export interface WorldSnapshot { countries: CountryScore[]; generatedAt: number; liveFeed: LiveFeedItem[]; }

export interface PlaceResult {
  ok: boolean; message: string; actionId: string; kind: FlagKind; points: number;
  comboBonus: number; comboStep: number; sessionContribution: number;
  stock: number; flashPacks: number; grandFlags: number;
}

export interface LeaderboardEntry { rank: number; country: CountryScore; score: number; isPlayer: boolean; }
export interface AroundMe { entries: LeaderboardEntry[]; playerRank: number; gap: number; aboveName: string | null; }

export interface ShopProduct {
  id: string; category: 'flash' | 'grand' | 'cosmetic'; label: string; description: string;
  priceFcfa: number; quantity: number; cosmeticId?: CosmeticId;
}

export interface OrderResult { ok: boolean; status: 'credited' | 'refused'; message: string; inventory: Inventory; }
export interface ChestResult { ok: boolean; message: string; daily: DailyState; stock: StockState; flashPacks: number; }

export interface EffectEvent { id: string; iso: string; kind: FlagKind; delta: number; comboBonus: number; cosmetic?: CosmeticId; }
export interface ShareCardData {
  iso: string; countryName: string; rank: number; weeklyScore: number;
  sessionContribution: number; gap: number; aboveName: string | null; cupName: string;
}
