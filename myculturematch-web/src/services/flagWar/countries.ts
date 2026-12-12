import type { CountryScore } from './types';

export interface CountrySeed extends Omit<CountryScore, 'flashExpiresAt'> { flashInMin: number; }

/** 19 pays de la maquette Flag Wars (scores initiaux figés : aucun bot, §20.5). */
export const COUNTRY_SEEDS: CountrySeed[] = [
  { iso: 'CA', numeric: '124', name: 'Canada', region: 'Amériques', color: '#EF4444', lat: 56.1, lon: -106.3, weekly: 48210, lifetime: 312400, trend: 'up', heat: 0.95, flashPts: 15, flashInMin: 12 },
  { iso: 'MA', numeric: '504', name: 'Maroc', region: 'Afrique', color: '#DC2626', lat: 31.8, lon: -7.1, weekly: 46905, lifetime: 298100, trend: 'flat', heat: 0.9, flashPts: 9, flashInMin: 9 },
  { iso: 'FR', numeric: '250', name: 'France', region: 'Europe', color: '#3B82F6', lat: 46.2, lon: 2.2, weekly: 45120, lifetime: 289500, trend: 'up', heat: 0.88, flashPts: 12, flashInMin: 14 },
  { iso: 'BR', numeric: '076', name: 'Brésil', region: 'Amériques', color: '#22C55E', lat: -14.2, lon: -51.9, weekly: 42840, lifetime: 265000, trend: 'flat', heat: 0.8, flashPts: 0, flashInMin: 0 },
  { iso: 'JP', numeric: '392', name: 'Japon', region: 'Asie', color: '#F43F5E', lat: 36.2, lon: 138.2, weekly: 39510, lifetime: 241800, trend: 'up', heat: 0.75, flashPts: 6, flashInMin: 8 },
  { iso: 'MX', numeric: '484', name: 'Mexique', region: 'Amériques', color: '#10B981', lat: 23.6, lon: -102.5, weekly: 37190, lifetime: 210400, trend: 'down', heat: 0.68, flashPts: 0, flashInMin: 0 },
  { iso: 'DZ', numeric: '012', name: 'Algérie', region: 'Afrique', color: '#16A34A', lat: 28.0, lon: 1.6, weekly: 35440, lifetime: 198200, trend: 'up', heat: 0.72, flashPts: 3, flashInMin: 11 },
  { iso: 'US', numeric: '840', name: 'États-Unis', region: 'Amériques', color: '#2563EB', lat: 39.8, lon: -98.5, weekly: 31200, lifetime: 274000, trend: 'flat', heat: 0.65, flashPts: 0, flashInMin: 0 },
  { iso: 'DE', numeric: '276', name: 'Allemagne', region: 'Europe', color: '#EAB308', lat: 51.1, lon: 10.4, weekly: 24980, lifetime: 185000, trend: 'flat', heat: 0.6, flashPts: 0, flashInMin: 0 },
  { iso: 'IN', numeric: '356', name: 'Inde', region: 'Asie', color: '#F97316', lat: 20.6, lon: 78.9, weekly: 21450, lifetime: 179300, trend: 'up', heat: 0.64, flashPts: 0, flashInMin: 0 },
  { iso: 'NG', numeric: '566', name: 'Nigeria', region: 'Afrique', color: '#16A34A', lat: 9.1, lon: 8.7, weekly: 14820, lifetime: 112400, trend: 'up', heat: 0.58, flashPts: 0, flashInMin: 0 },
  { iso: 'PT', numeric: '620', name: 'Portugal', region: 'Europe', color: '#EF4444', lat: 39.4, lon: -8.2, weekly: 2910, lifetime: 44120, trend: 'flat', heat: 0.52, flashPts: 0, flashInMin: 0 },
  { iso: 'SN', numeric: '686', name: 'Sénégal', region: 'Afrique', color: '#22C55E', lat: 14.5, lon: -14.4, weekly: 2858, lifetime: 51900, trend: 'up', heat: 0.76, flashPts: 6, flashInMin: 13 },
  { iso: 'ES', numeric: '724', name: 'Espagne', region: 'Europe', color: '#F59E0B', lat: 40.4, lon: -3.7, weekly: 2840, lifetime: 49850, trend: 'up', heat: 0.84, flashPts: 6, flashInMin: 14 },
  { iso: 'BJ', numeric: '204', name: 'Bénin', region: 'Afrique', color: '#10B981', lat: 9.3, lon: 2.3, weekly: 2815, lifetime: 47200, trend: 'up', heat: 0.79, flashPts: 3, flashInMin: 10 },
  { iso: 'CI', numeric: '384', name: "Côte d'Ivoire", region: 'Afrique', color: '#F97316', lat: 7.5, lon: -5.5, weekly: 2790, lifetime: 45800, trend: 'flat', heat: 0.62, flashPts: 0, flashInMin: 0 },
  { iso: 'CM', numeric: '120', name: 'Cameroun', region: 'Afrique', color: '#16A34A', lat: 7.3, lon: 12.3, weekly: 2680, lifetime: 41300, trend: 'down', heat: 0.5, flashPts: 0, flashInMin: 0 },
  { iso: 'TG', numeric: '768', name: 'Togo', region: 'Afrique', color: '#EAB308', lat: 8.6, lon: 0.8, weekly: 2410, lifetime: 34900, trend: 'up', heat: 0.55, flashPts: 0, flashInMin: 0 },
  { iso: 'MC', numeric: '492', name: 'Monaco', region: 'Europe', color: '#EF4444', lat: 43.73, lon: 7.42, weekly: 1920, lifetime: 28400, trend: 'up', heat: 0.66, flashPts: 3, flashInMin: 7 },
];
