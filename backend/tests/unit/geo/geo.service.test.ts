import { describe, expect, it } from 'vitest';
import { listCities, listCountries, listStates } from '../../../src/modules/geo/geo.service';

describe('géographie hors-ligne', () => {
  it('liste les pays avec leur code ISO et leurs régions', () => {
    const countries = listCountries();
    expect(countries.length).toBeGreaterThan(200);
    const benin = countries.find((c) => c.iso2 === 'BJ');
    expect(benin).toMatchObject({ name: 'Benin', emoji: '🇧🇯', hasStates: true });
  });

  it('liste les régions puis les villes d’un pays', () => {
    const states = listStates('bj');
    expect(states.some((s) => s.name === 'Alibori Department')).toBe(true);
    const cities = listCities('BJ', 'AL');
    expect(cities.map((c) => c.name)).toContain('Kandi');
    const all = listCities('BJ');
    expect(all.length).toBeGreaterThan(40);
    expect(all.map((c) => c.name)).toContain('Zagnanado');
  });

  it('renvoie une liste vide pour un pays inconnu', () => {
    expect(listStates('ZZ')).toEqual([]);
    expect(listCities('ZZ')).toEqual([]);
  });
});
