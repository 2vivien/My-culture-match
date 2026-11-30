import { City, Country, State } from 'country-state-city';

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

/** Villes d'un pays, ou d'une région quand `stateCode` est fourni. */
export function listCities(countryCode: string, stateCode?: string): GeoCityDto[] {
  const code = countryCode.toUpperCase();
  const cities = stateCode
    ? City.getCitiesOfState(code, stateCode.toUpperCase())
    : City.getCitiesOfCountry(code);
  return (cities ?? []).map((city) => ({ id: city.name, name: city.name }));
}
