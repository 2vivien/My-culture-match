import { afterEach, describe, expect, it, vi } from 'vitest';
// Logique pure du front (aucun DOM) : testée ici car le web n'a pas encore de runner unitaire.
import { classifyGeoError, computeMapStatus, GEO_MESSAGES, type MapStatusInput } from '../../../../myculturematch-web/src/lib/mapState';

// Cycle check-in : ni permission GPS, ni partage continu, ni fraîcheur heartbeat.
const base: MapStatusInput = { loading: false, failed: false, checkinCount: 3 };

describe('computeMapStatus', () => {
  it('prêt quand il y a des check-ins visibles', () => {
    expect(computeMapStatus(base)).toBe('ready');
  });

  it('vide quand personne n’a publié dans la zone', () => {
    expect(computeMapStatus({ ...base, checkinCount: 0 })).toBe('empty');
  });

  it('le chargement prime sur tout le reste', () => {
    expect(computeMapStatus({ ...base, loading: true, failed: true, checkinCount: 0 })).toBe('loading');
    expect(computeMapStatus({ ...base, loading: true, checkinCount: 3 })).toBe('loading');
  });

  it('une erreur n’est jamais présentée comme un état vide', () => {
    expect(computeMapStatus({ ...base, failed: true, checkinCount: 0 })).toBe('error');
    expect(computeMapStatus({ ...base, failed: true, checkinCount: 3 })).toBe('error');
  });

  it('les anciens états de partage continu ne sont plus des statuts carte', () => {
    const legacySharingFlags = { ghostMode: true, sharingEnabled: false, positionStale: true };
    expect(computeMapStatus({ ...base, ...legacySharingFlags } as MapStatusInput)).toBe('ready');
    expect(computeMapStatus({ ...base, ...legacySharingFlags, checkinCount: 0 } as MapStatusInput)).toBe('empty');
  });
});

describe('classifyGeoError', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reconnaît les codes de GeolocationPositionError', () => {
    vi.stubGlobal('navigator', { geolocation: {} });
    expect(classifyGeoError({ code: 1 })).toBe('denied');
    expect(classifyGeoError({ code: 2 })).toBe('unavailable');
    expect(classifyGeoError({ code: 3 })).toBe('timeout');
  });

  it('retombe sur « unknown » pour une erreur inconnue ou un code texte (erreur d’API)', () => {
    vi.stubGlobal('navigator', { geolocation: {} });
    expect(classifyGeoError(new Error('x'))).toBe('unknown');
    expect(classifyGeoError({ code: 'LOCATION_CONSENT_REQUIRED' })).toBe('unknown');
    expect(classifyGeoError(null)).toBe('unknown');
  });

  it('signale un navigateur sans géolocalisation', () => {
    vi.stubGlobal('navigator', {});
    expect(classifyGeoError({ code: 1 })).toBe('unsupported');
  });

  it('chaque problème a un message en français', () => {
    for (const key of ['denied', 'unavailable', 'timeout', 'unsupported', 'unknown'] as const) {
      expect(GEO_MESSAGES[key].title.length).toBeGreaterThan(5);
      expect(GEO_MESSAGES[key].hint.length).toBeGreaterThan(10);
    }
  });
});
