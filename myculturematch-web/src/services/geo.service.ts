import { useQuery } from '@tanstack/react-query';
import { GetLanguages } from 'react-country-state-city';
import { api } from './api';

export interface GeoCountry {
  id: string;
  name: string;
  iso2: string;
  phone_code: string;
  emoji: string;
  hasStates: boolean;
}

export interface GeoState {
  id: string;
  name: string;
  state_code: string;
  hasCities: boolean;
}

export interface GeoCity {
  id: string;
  name: string;
}

export interface GeoLanguage {
  code: string;
  name: string;
  native: string;
}

/** Pays depuis le référentiel backend `country-state-city` (hors-ligne, ISO 3166). */
export function useCountries() {
  return useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: () => api.get<GeoCountry[]>('/api/geo/countries'),
    staleTime: Infinity,
  });
}

/** Régions d'un pays, identifiées par son code ISO2. */
export function useStates(countryCode: string | null) {
  return useQuery({
    queryKey: ['geo', 'states', countryCode],
    queryFn: () => api.get<GeoState[]>(`/api/geo/states/${countryCode}`),
    enabled: countryCode != null,
    staleTime: Infinity,
  });
}

/** Villes d'une région, ou du pays entier pour les pays sans région. */
export function useCities(countryCode: string | null, stateCode: string | null) {
  return useQuery({
    queryKey: ['geo', 'cities', countryCode, stateCode],
    queryFn: () =>
      api.get<GeoCity[]>(
        stateCode ? `/api/geo/cities/${countryCode}/${stateCode}` : `/api/geo/cities/${countryCode}`,
      ),
    enabled: countryCode != null,
    staleTime: Infinity,
  });
}

/** Langues (liste statique locale, country-state-city ne fournit pas de/langues par pays). */
export function useLanguages() {
  return useQuery({
    queryKey: ['geo', 'languages'],
    queryFn: async () => (await GetLanguages()) as GeoLanguage[],
    staleTime: Infinity,
  });
}
