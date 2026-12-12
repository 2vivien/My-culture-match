import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const redis = { get: vi.fn(), set: vi.fn(), del: vi.fn() };
  const limit = vi.fn();
  const where = vi.fn(() => ({ limit }));
  const from = vi.fn(() => ({ where }));
  const select = vi.fn(() => ({ from }));
  const updWhere = vi.fn();
  const updSet = vi.fn((_values?: unknown) => ({ where: updWhere }));
  const update = vi.fn(() => ({ set: updSet }));
  return { redis, limit, select, update, updSet, updWhere };
});
vi.mock('../../../src/infrastructure/redis', () => ({ redis: h.redis }));
vi.mock('../../../src/infrastructure/database', () => ({
  db: { select: h.select, update: h.update },
  schema: {
    users: {
      id: 'users.id',
      location: 'users.location',
      residenceCountry: 'users.residenceCountry',
      residenceCity: 'users.residenceCity',
      residenceDetectedAt: 'users.residenceDetectedAt',
    },
  },
}));

import { detectLocationForUser, lookupGeoByIp } from '../../../src/shared/utils/geo';

const fetchMock = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  h.redis.get.mockResolvedValue(null);
  h.redis.set.mockResolvedValue('OK');
  h.redis.del.mockResolvedValue(1);
  h.updWhere.mockResolvedValue(undefined);
  h.limit.mockResolvedValue([{ residenceDetectedAt: null }]);
});
afterEach(() => vi.unstubAllGlobals());

const apiOk = (body: unknown) => ({ ok: true, json: async () => body });

describe('lookupGeoByIp', () => {
  it.each(['', 'unknown', '127.0.0.1', '10.1.2.3', '192.168.0.4', '172.16.5.5', '172.31.0.1', '::1', 'localhost'])(
    'ne résout pas l’adresse privée ou inconnue « %s »',
    async (ip) => {
      await expect(lookupGeoByIp(ip)).resolves.toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('résout une IP publique avec pays, région et ville', async () => {
    fetchMock.mockResolvedValue(apiOk({
      success: true, country: 'France', region: 'Auvergne-Rhône-Alpes', city: 'Lyon',
    }));
    await expect(lookupGeoByIp('172.32.0.1')).resolves.toEqual({
      country: 'France', region: 'Auvergne-Rhône-Alpes', city: 'Lyon',
    });
  });

  it('utilise HTTPS, met en cache 1h sous une clé hachée (IP jamais en clair)', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'France', city: 'Paris' }));
    await expect(lookupGeoByIp('8.8.8.8')).resolves.toEqual({ country: 'France', city: 'Paris' });
    const url = String(fetchMock.mock.calls[0]![0]);
    expect(url).toContain('https://');
    expect(url).toContain('ipwho.is/8.8.8.8');
    const [key, , , ttl] = h.redis.set.mock.calls[0]!;
    expect(String(key)).toMatch(/^geo:ip:[0-9a-f]{64}$/);
    expect(String(key)).not.toContain('8.8.8.8');
    expect(ttl).toBe(3600);
  });

  it('sert le cache Redis sans appeler le réseau', async () => {
    h.redis.get.mockResolvedValue(JSON.stringify({ country: 'Italie', city: 'Rome' }));
    await expect(lookupGeoByIp('8.8.4.4')).resolves.toEqual({ country: 'Italie', city: 'Rome' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('renvoie null sur une erreur HTTP (quota notamment)', async () => {
    fetchMock.mockResolvedValue({ ok: false });
    await expect(lookupGeoByIp('8.8.8.8')).resolves.toBeNull();
    expect(h.redis.set).not.toHaveBeenCalled();
  });

  it('renvoie null si le fournisseur rapporte un échec', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: false }));
    await expect(lookupGeoByIp('8.8.8.8')).resolves.toBeNull();
    expect(h.redis.set).not.toHaveBeenCalled();
  });

  it('avale les erreurs réseau (best-effort)', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'));
    await expect(lookupGeoByIp('8.8.8.8')).resolves.toBeNull();
  });
});

describe('detectLocationForUser', () => {
  it('ne fait rien sans IP', async () => {
    await detectLocationForUser('u1');
    expect(h.select).not.toHaveBeenCalled();
  });

  it('première détection : écrase une ancienne résidence déclarée user (jamais détectée)', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'France', region: 'Pays de la Loire', city: 'Nantes' }));
    await detectLocationForUser('u1', '8.8.8.8');
    expect(h.updSet).toHaveBeenCalledWith(expect.objectContaining({
      residenceCountry: 'France',
      residenceRegion: 'Pays de la Loire',
      residenceCity: 'Nantes',
      residenceSource: 'ip',
      residenceDetectedAt: expect.any(Date),
    }));
  });

  it('ne redétecte pas si la résidence a déjà été détectée une fois (figée)', async () => {
    h.limit.mockResolvedValue([{ residenceDetectedAt: new Date() }]);
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'France', city: 'Paris' }));
    await detectLocationForUser('u1', '8.8.8.8');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(h.update).not.toHaveBeenCalled();
  });

  it('ne touche à rien si le lookup échoue (jamais effacer sur échec)', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'));
    await detectLocationForUser('u1', '8.8.8.8');
    expect(h.update).not.toHaveBeenCalled();
  });

  it('enregistre la résidence en champs dédiés, sans écrire users.location', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'France', region: 'Pays de la Loire', city: 'Nantes' }));
    await detectLocationForUser('u1', '8.8.8.8');
    expect(h.updSet).toHaveBeenCalledWith(expect.objectContaining({
      residenceCountry: 'France',
      residenceRegion: 'Pays de la Loire',
      residenceCity: 'Nantes',
      residenceSource: 'ip',
      residenceDetectedAt: expect.any(Date),
    }));
    expect(h.updSet.mock.calls[0]![0]).not.toHaveProperty('location');
  });

  it('laisse région et ville vides si le fournisseur ne les fournit pas', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'Belgique' }));
    await detectLocationForUser('u1', '8.8.8.8');
    expect(h.updSet).toHaveBeenCalledWith(expect.objectContaining({
      residenceCountry: 'Belgique', residenceRegion: null, residenceCity: null,
    }));
  });

  it('libère le verrou et ne lève jamais d’erreur si la base échoue', async () => {
    fetchMock.mockResolvedValue(apiOk({ success: true, country: 'France', city: 'Paris' }));
    h.updWhere.mockRejectedValue(new Error('db down'));
    await expect(detectLocationForUser('u1', '8.8.8.8')).resolves.toBeUndefined();
    expect(h.redis.del).toHaveBeenCalledWith('geo:detecting:u1');
  });
});
