import { describe, expect, it } from 'vitest';
import {
  CHECKIN_COORD_GRID_DEG, checkinPublishSchema, checkinQuerySchema, snapCheckinCoordinate,
} from '../../../src/modules/location/map-checkins.schemas';

const valid = { latitude: 6.3711, longitude: 2.4187, visibility: 'mutual_friends' };

describe('checkinPublishSchema — validation stricte', () => {
  it('accepte des coordonnées valides et normalise une note vide en null', () => {
    expect(checkinPublishSchema.parse(valid)).toMatchObject({ ...valid, note: null });
    expect(checkinPublishSchema.parse({ ...valid, note: '  Bali  ' }).note).toBe('Bali');
    expect(checkinPublishSchema.parse({ ...valid, note: '' }).note).toBeNull();
  });

  it('rejette les coordonnées hors bornes et non finies', () => {
    for (const latitude of [90.1, -90.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(checkinPublishSchema.safeParse({ ...valid, latitude }).success).toBe(false);
    }
    for (const longitude of [180.1, -180.1, Number.NaN]) {
      expect(checkinPublishSchema.safeParse({ ...valid, longitude }).success).toBe(false);
    }
    expect(checkinPublishSchema.safeParse({ ...valid, latitude: 0, longitude: 0 }).success).toBe(true);
  });

  it('rejette une note de plus de 100 caractères et une visibilité inconnue', () => {
    expect(checkinPublishSchema.safeParse({ ...valid, note: 'x'.repeat(100) }).success).toBe(true);
    expect(checkinPublishSchema.safeParse({ ...valid, note: 'x'.repeat(101) }).success).toBe(false);
    expect(checkinPublishSchema.safeParse({ ...valid, visibility: 'everyone' }).success).toBe(false);
  });

  it('rejette un expiresAt fourni par le client (strict)', () => {
    expect(checkinPublishSchema.safeParse({ ...valid, expiresAt: new Date().toISOString() }).success).toBe(false);
  });
});

describe('checkinQuerySchema — zone bornée', () => {
  it('exige lat/lon, borne le rayon et rejette les clés inconnues', () => {
    expect(checkinQuerySchema.parse({ lat: '6.37', lon: '2.39' })).toMatchObject({ lat: 6.37, lon: 2.39, radiusKm: 25 });
    expect(checkinQuerySchema.safeParse({ lat: '6.37', lon: '2.39', radiusKm: '101' }).success).toBe(false);
    expect(checkinQuerySchema.safeParse({ lat: '6.37', lon: '2.39', radiusKm: '0' }).success).toBe(false);
    expect(checkinQuerySchema.safeParse({ lat: '', lon: '2.39' }).success).toBe(false);
    expect(checkinQuerySchema.safeParse({ lat: '6.37' }).success).toBe(false);
    expect(checkinQuerySchema.safeParse({ lat: '6.37', lon: '2.39', q: 'x' }).success).toBe(false);
  });
});

describe('snapCheckinCoordinate — arrondi déterministe à l’écriture', () => {
  it('utilise une grille de 0,002° et éloigne la coordonnée soumise', () => {
    expect(CHECKIN_COORD_GRID_DEG).toBe(0.002);
    const snapped = snapCheckinCoordinate(6.3711);
    expect(snapped).toBeCloseTo(6.372, 10);
    expect(snapped).not.toBe(6.3711);
  });

  it('est idempotent : deux lectures servent la même valeur stockée', () => {
    const latitude = snapCheckinCoordinate(6.3711);
    const longitude = snapCheckinCoordinate(2.4187);
    expect(snapCheckinCoordinate(latitude)).toBe(latitude);
    expect(snapCheckinCoordinate(longitude)).toBe(longitude);
    expect({ latitude, longitude }).toEqual({ latitude: snapCheckinCoordinate(6.3711), longitude: snapCheckinCoordinate(2.4187) });
  });
});
