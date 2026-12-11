/**
 * Centre d'exploration de la carte : zone consultée, distincte de la position personnelle (GPS)
 * et de la résidence approximative issue de l'IP. Aucune écriture serveur ne dépend de ce viewport.
 */
export interface MapViewport {
  lng: number;
  lat: number;
  zoom: number;
}

const STORAGE_KEY = 'mcm:mapViewport';

export const DEFAULT_MAP_VIEWPORT: MapViewport = { lng: 2.35, lat: 6.37, zoom: 3 };

/** Rejette toute valeur relue invalide (texte, NaN, hors bornes, zoom déraisonnable). */
export function isValidViewport(value: unknown): value is MapViewport {
  if (!value || typeof value !== 'object') return false;
  const { lng, lat, zoom } = value as Record<string, unknown>;
  return (
    typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180 &&
    typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90 &&
    typeof zoom === 'number' && Number.isFinite(zoom) && zoom >= 0 && zoom <= 22
  );
}

export function readMapViewport(): MapViewport | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidViewport(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveMapViewport(viewport: MapViewport): void {
  if (!isValidViewport(viewport) || typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(viewport));
  } catch {
    // Stockage indisponible ou plein : la carte reste utilisable sans persistance.
  }
}

export interface ResidenceHint {
  residenceCity?: string | null;
  residenceRegion?: string | null;
  residenceCountry?: string | null;
}

/**
 * Centre approximatif déduit de la résidence déclarée/estimée : ville > région > pays.
 * Sert uniquement au cadrage initial de la caméra, jamais de position personnelle ni de check-in.
 */
export function residenceFocus(residence: ResidenceHint): { query: string; zoom: number } | null {
  const city = residence.residenceCity?.trim();
  if (city) return { query: city, zoom: 11 };
  const region = residence.residenceRegion?.trim();
  if (region) return { query: region, zoom: 8 };
  const country = residence.residenceCountry?.trim();
  if (country) return { query: country, zoom: 5 };
  return null;
}

/** Priorité du premier affichage : viewport sauvegardé, puis résidence géocodée, puis défaut global. */
export function resolveInitialViewport(saved: MapViewport | null, geo: MapViewport | null): MapViewport {
  return saved ?? (geo && isValidViewport(geo) ? geo : null) ?? DEFAULT_MAP_VIEWPORT;
}
