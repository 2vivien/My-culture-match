import type { ShopProduct } from './types';

/** Catalogue boutique (§14) — prix FCFA figés côté « serveur » mock. */
export const SHOP_CATALOG: ShopProduct[] = [
  { id: 'flash-5', category: 'flash', label: '5 Packs Flash', description: '5 poses Flash (+3 chacune, temporaires 15 min)', priceFcfa: 500, quantity: 5 },
  { id: 'flash-15', category: 'flash', label: '15 Packs Flash', description: '15 poses Flash (+45 points temporaires possibles)', priceFcfa: 1200, quantity: 15 },
  { id: 'grand-1', category: 'grand', label: '1 Grand Drapeau', description: '+10 points permanents', priceFcfa: 800, quantity: 1 },
  { id: 'grand-3', category: 'grand', label: '3 Grands Drapeaux', description: '+30 points permanents · plafond 3 achats/heure', priceFcfa: 2000, quantity: 3 },
  { id: 'cos-golden', category: 'cosmetic', label: 'Mât doré', description: 'Badge doré sur ton pays — 100 % visuel, 0 point', priceFcfa: 350, quantity: 1, cosmeticId: 'golden_mast' },
  { id: 'cos-shock', category: 'cosmetic', label: 'Onde de choc', description: 'Onde amplifiée à chaque pose — 0 point', priceFcfa: 450, quantity: 1, cosmeticId: 'shockwave' },
  { id: 'cos-sparks', category: 'cosmetic', label: "Traînée d'étincelles", description: 'Gerbe lumineuse autour du pays — 0 point', priceFcfa: 600, quantity: 1, cosmeticId: 'sparks' },
];

export const GRAND_HOURLY_LIMIT = 3;
