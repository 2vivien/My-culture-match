/** Lecture de la réponse du géocodage serveur (logique pure, sans réseau). */

export interface PlaceSearchResult {
  key: string;
  label: string;
  latitude: number;
  longitude: number;
}

/** Nombre maximal de niveaux publics conservés (quartier + ville) : le libellé reste court et local. */
const PLACE_LABEL_LEVELS = 2;

/**
 * Mots-clés signalant une voie. Un segment qui en contient est une adresse (numéro + voie), jamais un
 * niveau public : on le supprime pour ne jamais afficher la rue exacte.
 */
const STREET_TOKENS = new Set([
  'rue', 'ruelle', 'avenue', 'av', 'boulevard', 'bd', 'bld', 'blvd', 'place', 'chemin', 'route',
  'impasse', 'allee', 'quai', 'cours', 'square', 'passage', 'lotissement', 'residence', 'villa',
  'sentier', 'pont', 'carrefour', 'rond', 'autoroute', 'voie', 'promenade', 'esplanade', 'faubourg',
  'street', 'road', 'lane', 'drive', 'court', 'way', 'highway', 'parkway', 'plaza', 'terrace',
  'close', 'crescent',
]);

/** Un segment est une adresse s'il commence par un numéro/code postal ou contient un mot de voie. */
function isAddressSegment(segment: string): boolean {
  const trimmed = segment.trim();
  if (!trimmed) return true;
  if (/^\d/.test(trimmed)) return true;
  const tokens = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return tokens.some((token) => STREET_TOKENS.has(token));
}

/**
 * Construit le libellé public d'un résultat de géocodage à partir des seuls niveaux localité/quartier/
 * ville : les segments d'adresse (numéro, nom de voie) sont supprimés. Renvoie '' si rien de public
 * ne subsiste (l'appelant retombe alors sur les coordonnées).
 */
export function publicPlaceLabel(label: string | null | undefined): string {
  const raw = (label ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  return raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !isAddressSegment(part))
    .slice(0, PLACE_LABEL_LEVELS)
    .join(', ');
}

/** Transforme la réponse de `GET /api/location/geocode` en résultats affichables (lat/lon valides, libellé public). */
export function mapGeocodeResults(payload: unknown): PlaceSearchResult[] {
  const rows = (payload as { results?: unknown } | null)?.results;
  if (!Array.isArray(rows)) return [];
  const out: PlaceSearchResult[] = [];
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const { label, latitude, longitude } = row as { label?: unknown; latitude?: unknown; longitude?: unknown };
    if (typeof latitude !== 'number' || typeof longitude !== 'number' || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
    const short = typeof label === 'string' ? publicPlaceLabel(label) : '';
    out.push({ key: `${out.length}:${latitude},${longitude}`, label: short || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`, latitude, longitude });
  }
  return out;
}
