import { describe, expect, it } from 'vitest';
import { aspectHarmony, natalChart, synastry } from '../../../src/modules/love/love.astro';

const utc = (iso: string): Date => new Date(iso);
const utcN = (y: number, mo: number, d: number, h = 12): Date => new Date(Date.UTC(y, mo, d, h, 0, 0));

describe('thème natal', () => {
  it('signe solaire sur dates connues', () => {
    expect(natalChart(utcN(2000, 5, 21, 12))?.planets.sun.sign).toBe('cancer');
    expect(natalChart(utc('1990-01-15T12:00:00Z'))?.planets.sun.sign).toBe('capricorn');
    expect(natalChart(utc('1985-03-21T12:00:00Z'))?.planets.sun.sign).toBe('aries');
  });

  it('signe lunaire : nouvelle lune du 1er janv. 2000 ≈ Soleil en Capricorne', () => {
    const chart = natalChart(utcN(2000, 0, 6, 18));
    expect(chart?.planets.moon.sign).toBe('capricorn');
    expect(chart?.planets.sun.sign).toBe('capricorn');
  });

  it('déterministe : même entrée, même thème', () => {
    const a = natalChart(utc('1992-07-04T08:30:00Z'), 48.85, 2.35);
    const b = natalChart(utc('1992-07-04T08:30:00Z'), 48.85, 2.35);
    expect(a).toEqual(b);
  });

  it('longitudes finies et bornées [0,360)', () => {
    const chart = natalChart(utc('1975-11-30T23:59:00Z'), -33.86, 151.21);
    expect(chart).not.toBeNull();
    for (const p of Object.values(chart!.planets)) {
      expect(Number.isFinite(p.longitude)).toBe(true);
      expect(p.longitude).toBeGreaterThanOrEqual(0);
      expect(p.longitude).toBeLessThan(360);
    }
  });

  it('sans heure/lieu : ascendant et maisons null, planètes présentes', () => {
    const chart = natalChart(utc('1990-05-17T00:00:00Z'));
    expect(chart?.ascendant).toBeNull();
    expect(chart?.houses).toBeNull();
    expect(chart?.planets.sun.sign).toBe('taurus');
    expect(chart?.hasTimePlace).toBe(false);
  });

  it('avec heure et lieu : ascendant calculé, 12 pointes dont la 1re = ascendant', () => {
    const chart = natalChart(utcN(2000, 0, 1, 12), 0, 0);
    expect(chart?.hasTimePlace).toBe(true);
    expect(chart?.ascendant?.sign).toBe('aries');
    expect(chart?.houses).toHaveLength(12);
    expect(Math.abs(chart!.houses![0]! - chart!.ascendant!.longitude)).toBeLessThan(0.001);
  });

  it('entrée invalide → null', () => {
    expect(natalChart(new Date('n/a'))).toBeNull();
  });
});

describe('aspects et synastrie', () => {
  it('trigone plus harmonieux qu’un carré', () => {
    expect(aspectHarmony(0, 120)).toBeGreaterThan(aspectHarmony(0, 90));
    expect(aspectHarmony(0, 0)).toBeCloseTo(0.85, 5);
  });

  it('synastrie symétrique et bornée', () => {
    const a = natalChart(utc('1990-05-17T10:00:00Z'), 48.85, 2.35)!;
    const b = natalChart(utc('1993-09-02T21:40:00Z'), 45.76, 4.83)!;
    const ab = synastry(a, b);
    const ba = synastry(b, a);
    expect(Math.abs(ab.score - ba.score)).toBeLessThan(1e-9);
    expect(ab.score).toBeGreaterThanOrEqual(0);
    expect(ab.score).toBeLessThanOrEqual(1);
    expect(ab.label).toMatch(/forte|harmonieuse|nuancée|tendue/);
  });

  it('un thème avec lui-même dépasse le neutre', () => {
    const a = natalChart(utc('1988-02-14T06:15:00Z'), 50.85, 4.35)!;
    expect(synastry(a, a).score).toBeGreaterThan(0.5);
  });

  it('sans maisons des deux côtés : repli renormalisé, borné', () => {
    const a = natalChart(utc('1991-04-01T00:00:00Z'))!;
    const b = natalChart(utc('1994-12-24T00:00:00Z'))!;
    const s = synastry(a, b);
    expect(s.score).toBeGreaterThanOrEqual(0);
    expect(s.score).toBeLessThanOrEqual(1);
  });
});
