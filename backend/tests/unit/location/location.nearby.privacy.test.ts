import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chain } from '../helpers/drizzle-fake';
import { obfuscatePosition } from '../../../src/modules/location/location.privacy';

/**
 * P0 : GET /location/nearby ne doit jamais exposer la position exacte d'un tiers.
 * - l'origine vient uniquement de la position stockée du compte authentifié ;
 * - la distance renvoyée est calculée depuis la position PUBLIQUE (obfusquée) et arrondie en paliers grossiers.
 */

const SECRET = 'unit-test-secret-unit-test-secret-32';

const h = vi.hoisted(() => ({
  select: vi.fn(),
  viewableFieldsFor: vi.fn(),
}));

vi.mock('../../../src/infrastructure/database', () => {
  const schema = new Proxy({}, { get: (_t, table: string) => new Proxy({}, { get: (_c, col: string) => `${table}.${col}` }) });
  return { db: { select: h.select, update: vi.fn(), insert: vi.fn(), delete: vi.fn() }, schema };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: { get: vi.fn(), set: vi.fn(), del: vi.fn() } }));
vi.mock('../../../src/infrastructure/websocket', () => ({ emitToUser: vi.fn() }));
vi.mock('../../../src/modules/consent/consent.service', () => ({ viewableFieldsFor: h.viewableFieldsFor }));
// Environnement réel (logger, Meilisearch… en ont besoin à l'import) + secret fixe pour un floutage déterministe.
vi.mock('../../../src/config/env', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../src/config/env')>();
  return { ...real, env: { ...real.env, BETTER_AUTH_SECRET: 'unit-test-secret-unit-test-secret-32', LOCATION_JITTER_SECRET: undefined } };
});

import { coarseDistanceKm, getPeopleNearby } from '../../../src/modules/location/location.service';
import { haversineKm } from '../../../src/modules/users/users.service';

const ORIGIN = { latitude: 6.37, longitude: 2.39 };

interface CandidateOverrides {
  id?: string;
  latitude?: number;
  longitude?: number;
  precision?: 'approximate' | 'area';
  showDistance?: boolean;
}

function candidate(over: CandidateOverrides = {}) {
  return {
    id: 'cand',
    name: 'Awa',
    username: 'awa',
    avatar: null,
    bio: null,
    country: 'Bénin',
    location: 'Cotonou',
    languages: ['fr'],
    values: ['famille'],
    intention: null,
    latitude: 6.41,
    longitude: 2.43,
    updated: new Date(),
    visibility: 'everyone',
    precision: 'approximate',
    ghost: false,
    showDistance: true,
    showActive: true,
    expiresAt: null,
    audienceMode: 'default',
    ...over,
  };
}

const viewerRow = (over: Record<string, unknown> = {}) => ({
  latitude: ORIGIN.latitude,
  longitude: ORIGIN.longitude,
  sharingEnabled: true,
  values: ['famille'],
  languages: ['fr'],
  country: 'Bénin',
  ...over,
});

/** Ordonnance les 5 requêtes de getPeopleNearby : viewer, compagnons, blocages, candidats, audience. */
function queueNearby(candidates: ReturnType<typeof candidate>[], listedRows: Array<{ ownerId: string }> = [], viewer = viewerRow()) {
  h.select
    .mockReturnValueOnce(chain([viewer]))
    .mockReturnValueOnce(chain([]))
    .mockReturnValueOnce(chain([]))
    .mockReturnValueOnce(chain(candidates))
    .mockReturnValueOnce(chain(listedRows));
}

const callGet = getPeopleNearby as (userId: string, queryOrigin?: unknown) => ReturnType<typeof getPeopleNearby>;

beforeEach(() => {
  vi.clearAllMocks();
  h.viewableFieldsFor.mockResolvedValue(new Map());
});

describe('coarseDistanceKm', () => {
  it('arrondit au kilomètre sous 10 km, sans décimale', () => {
    expect(coarseDistanceKm(0.4)).toBe(1);
    expect(coarseDistanceKm(4.4)).toBe(4);
    expect(coarseDistanceKm(9.4)).toBe(9);
  });

  it('arrondit par paliers de 5 km au-dessus de 10 km', () => {
    expect(coarseDistanceKm(10)).toBe(10);
    expect(coarseDistanceKm(12.4)).toBe(10);
    expect(coarseDistanceKm(12.6)).toBe(15);
    expect(coarseDistanceKm(47.6)).toBe(50);
  });

  it('ne renvoie jamais de distance fractionnaire', () => {
    for (const km of [0, 0.1, 1.9, 9.99, 10, 10.01, 24.9, 49.9, 60]) {
      expect(Number.isInteger(coarseDistanceKm(km))).toBe(true);
    }
  });
});

describe('GET /location/nearby — origine et distance publiques', () => {
  it('sans partage activé : renvoie une liste vide, même avec une origine de requête fournie', async () => {
    h.select.mockReturnValueOnce(chain([viewerRow({ sharingEnabled: false, latitude: null, longitude: null })]));
    const result = await callGet('viewer', { latitude: 48.85, longitude: 2.35 });
    expect(result).toEqual({ people: [], total: 0 });
    // Seule la lecture de la position stockée a eu lieu : aucune requête de voisinage.
    expect(h.select).toHaveBeenCalledTimes(1);
  });

  it('ignore totalement lat/lon de la requête : l’origine est la position stockée du compte', async () => {
    // Le candidat est proche de la position stockée (Cotonou) mais très loin d'une origine de requête à Paris.
    queueNearby([candidate()]);
    const withFarQuery = await callGet('viewer', { latitude: 48.8566, longitude: 2.3522 });
    expect(withFarQuery.people.map((p) => p.id)).toEqual(['cand']);

    queueNearby([candidate()]);
    const withoutQuery = await callGet('viewer');
    expect(withoutQuery.people.map((p) => p.id)).toEqual(['cand']);
    expect(withFarQuery.people[0]?.distanceKm).toBe(withoutQuery.people[0]?.distanceKm);
  });

  it('calcule la distance depuis la position obfusquée, jamais depuis les coordonnées exactes', async () => {
    const c = candidate({ latitude: 6.412345, longitude: 2.434567 });
    queueNearby([c]);
    const result = await callGet('viewer');
    const p = result.people[0]!;

    const publicPosition = obfuscatePosition(c.latitude, c.longitude, c.id, 'approximate', SECRET);
    expect({ latitude: p.latitude, longitude: p.longitude }).toEqual(publicPosition);

    const expected = coarseDistanceKm(
      haversineKm(ORIGIN.latitude, ORIGIN.longitude, publicPosition.latitude, publicPosition.longitude),
    );
    expect(p.distanceKm).toBe(expected);
    expect(Number.isInteger(p.distanceKm)).toBe(true);
  });

  it('au-delà de 10 km, la distance renvoyée est un palier de 5 km', async () => {
    const c = candidate({ latitude: 6.6, longitude: 2.39 });
    queueNearby([c]);
    const result = await callGet('viewer');
    const distanceKm = result.people[0]!.distanceKm as number;
    expect(distanceKm).toBeGreaterThanOrEqual(10);
    expect(distanceKm % 5).toBe(0);
  });

  it('n’expose aucune coordonnée exacte du candidat', async () => {
    const c = candidate({ latitude: 6.412345, longitude: 2.434567 });
    queueNearby([c]);
    const result = await callGet('viewer');
    const p = result.people[0]!;

    expect(p.latitude).not.toBe(c.latitude);
    expect(p.longitude).not.toBe(c.longitude);
    expect(Object.values(p)).not.toContain(c.latitude);
    expect(Object.values(p)).not.toContain(c.longitude);
    expect(JSON.stringify(p)).not.toContain(String(c.latitude));
    expect(JSON.stringify(p)).not.toContain(String(c.longitude));
    expect(p).not.toHaveProperty('exactLatitude');
    expect(p).not.toHaveProperty('exactLongitude');
  });

  it('respecte showDistance=false : aucune distance n’est publiée', async () => {
    queueNearby([candidate({ showDistance: false })]);
    const result = await callGet('viewer');
    expect(result.people[0]?.distanceKm).toBeNull();
    expect(result.people[0]?.distanceLabel).toBeNull();
  });
});
