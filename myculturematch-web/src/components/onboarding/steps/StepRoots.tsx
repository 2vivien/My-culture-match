import React, { useMemo } from 'react';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { getEthnicities } from '@/src/lib/ethnic';
import { useCities, useCountries, useStates } from '@/src/services/geo.service';

interface StepRootsProps {
  country: string;
  region: string;
  ethnicity: string;
  village: string;
  residenceCountry: string;
  updateField: (field: string, value: unknown) => void;
  updateRoots: (roots: { country: string; region: string; ethnicity: string; village: string }) => void;
}

const labelClass =
  'text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block';

export const StepRoots: React.FC<StepRootsProps> = ({
  country,
  region,
  ethnicity,
  village,
  residenceCountry,
  updateField,
  updateRoots,
}) => {
  const { data: countries, isLoading: countriesLoading } = useCountries();
  const selectedCountry = countries?.find((c) => c.name === country);
  const { data: states, isLoading: statesLoading } = useStates(selectedCountry?.iso2 ?? null);
  const selectedState = states?.find((s) => s.name === region);
  const { data: cities, isLoading: citiesLoading } = useCities(
    selectedCountry?.iso2 ?? null,
    selectedState?.state_code ?? null,
  );

  const ethnicOptions = useMemo(
    () => getEthnicities(selectedCountry?.iso2 ?? null).map((value) => ({ value, label: value })),
    [selectedCountry?.iso2],
  );

  const countryOptions = (countries ?? []).map((c) => ({
    value: c.iso2,
    label: c.name,
    flag: c.emoji,
    meta: `+${c.phone_code}`,
  }));

  const stateOptions = (states ?? []).map((s) => ({ value: s.state_code, label: s.name }));
  const cityOptions = (cities ?? []).map((c) => ({ value: c.name, label: c.name }));

  const hasStates = selectedCountry?.hasStates ?? true;
  const stateReady = hasStates ? selectedState != null : selectedCountry != null;

  return (
    <div className="space-y-6">
      <div className="text-center md:text-left">
        <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold uppercase rounded-full tracking-wider">
          Origine
        </span>
        <h2 className="text-2xl sm:text-3xl font-black mt-3 text-zinc-900 dark:text-white">
          D'où venez-vous ?
        </h2>
        <p className="text-sm text-zinc-500 mt-2">
          Précisez vos origines. Plus c'est exact, plus les matchs culturels seront fins.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <label className={labelClass}>Pays de résidence</label>
          <SearchableSelect
            options={countryOptions}
            value={residenceCountry}
            onChange={(value) => updateField('residenceCountry', value as string)}
            placeholder="Sélectionnez votre pays de résidence..."
            showFlag
            loading={countriesLoading}
            inputClassName="p-5"
          />
        </div>
        <div className="space-y-2">
          <label className={labelClass}>Pays d'origine</label>
          <SearchableSelect
            options={countryOptions}
            value={selectedCountry?.iso2 ?? ''}
            onChange={(value) => {
              const picked = countries?.find((c) => c.iso2 === value);
              updateRoots({
                country: picked?.name ?? (value as string),
                region: '',
                ethnicity: '',
                village: '',
              });
            }}
            placeholder="Sélectionnez votre pays..."
            showFlag
            showMeta
            loading={countriesLoading}
            inputClassName="p-5"
          />
        </div>

        {!hasStates ? (
          <div className="space-y-2">
            <label className={labelClass}>Région d'origine</label>
            <p className="text-xs text-zinc-400 font-bold px-1">
              {selectedCountry ? "Ce pays n'a pas de région administrative." : "Choisissez d'abord un pays"}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            <label className={labelClass}>Région d'origine</label>
            <SearchableSelect
              options={stateOptions}
              value={selectedState?.state_code ?? ''}
              onChange={(value) => {
                const picked = states?.find((s) => s.state_code === value);
                updateRoots({ country, region: picked?.name ?? (value as string), ethnicity, village: '' });
              }}
              placeholder={selectedCountry ? 'Sélectionnez votre région...' : "Choisissez d'abord un pays"}
              loading={statesLoading}
              disabled={!selectedCountry}
              inputClassName="p-5"
            />
          </div>
        )}

        <div className="space-y-2">
          <label className={labelClass}>Ville d'origine</label>
          <SearchableSelect
            options={cityOptions}
            value={village}
            onChange={(value) => updateRoots({ country, region, ethnicity, village: value as string })}
            placeholder={
              stateReady ? 'Sélectionnez votre ville...' : "Choisissez d'abord un pays et une région"
            }
            loading={citiesLoading}
            disabled={!stateReady}
            emptyLabel="Aucune ville répertoriée pour cette région"
            inputClassName="p-5"
          />
        </div>

        <div className="space-y-2">
          <label className={labelClass}>Ethnie d'origine</label>
          <SearchableSelect
            options={ethnicOptions}
            value={ethnicity}
            onChange={(value) => updateRoots({ country, region, ethnicity: value as string, village })}
            placeholder={selectedCountry ? 'Sélectionnez votre ethnie...' : "Choisissez d'abord un pays"}
            disabled={!selectedCountry}
            emptyLabel="Aucune ethnie répertoriée pour ce pays"
            inputClassName="p-5"
          />
        </div>
      </div>
    </div>
  );
};
