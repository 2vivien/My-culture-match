import { City, Country, State } from 'country-state-city';
import allCities from 'all-the-cities';

/** Données géographiques hors-ligne (country-state-city) servies au front. */
export interface GeoCountryDto {
  id: string;
  name: string;
  iso2: string;
  phone_code: string;
  emoji: string;
  hasStates: boolean;
}

export interface GeoStateDto {
  id: string;
  name: string;
  state_code: string;
  hasCities: boolean;
}

export interface GeoCityDto {
  id: string;
  name: string;
}

export function listCountries(): GeoCountryDto[] {
  return Country.getAllCountries().map((country) => ({
    id: country.isoCode,
    name: country.name,
    iso2: country.isoCode,
    phone_code: country.phonecode,
    emoji: country.flag,
    hasStates: State.getStatesOfCountry(country.isoCode).length > 0,
  }));
}

export function listStates(countryCode: string): GeoStateDto[] {
  return State.getStatesOfCountry(countryCode.toUpperCase()).map((state) => ({
    id: state.isoCode,
    name: state.name,
    state_code: state.isoCode,
    hasCities: City.getCitiesOfState(countryCode.toUpperCase(), state.isoCode).length > 0,
  }));
}

/**
 * Villes d'un pays, ou d'une région quand `stateCode` est fourni.
 * `country-state-city` fournit les découpages administratifs, `all-the-cities`
 * complète avec les localités (villages inclus) du référentiel GeoNames.
 */
export function listCities(countryCode: string, stateCode?: string): GeoCityDto[] {
  const code = countryCode.toUpperCase();

  if (stateCode) {
    const fromState = City.getCitiesOfState(code, stateCode.toUpperCase()) ?? [];
    if (fromState.length > 0) {
      return dedupe(fromState.map((city) => ({ id: city.name, name: city.name })));
    }
  }

  // Fallback : toutes les localités du pays (le découpage regionnel n'est pas
  // mappable entre les deux référentiels).
  const fromCountry = allCities
    .filter((city) => city.country === code)
    .sort((a, b) => b.population - a.population || a.name.localeCompare(b.name, 'fr'))
    .slice(0, 2000)
    .map((city) => ({ id: city.name, name: city.name }));
  return dedupe(fromCountry);
}

function dedupe(cities: GeoCityDto[]): GeoCityDto[] {
  const seen = new Set<string>();
  return cities.filter((city) => {
    if (seen.has(city.name)) return false;
    seen.add(city.name);
    return true;
  });
}
