import { useQuery } from '@tanstack/react-query';
import { getAllLanguageOptions } from '@/src/lib/languages';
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

/** Langues vivantes ISO 639-3 (7 000+), traduites en français via Intl.DisplayNames. */
export function useLanguages() {
  return useQuery({
    queryKey: ['geo', 'languages'],
    queryFn: async () =>
      getAllLanguageOptions().map((l) => ({
        code: l.value,
        name: l.label,
        native: l.native ?? l.label,
      })),
    staleTime: Infinity,
  });
}
