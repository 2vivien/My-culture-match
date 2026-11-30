import React, { useMemo } from 'react';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { POPULAR_LANGUAGES } from '@/src/lib/languages';
import { useLanguages } from '@/src/services/geo.service';

interface StepLanguagesProps {
  languages: string[];
  toggleList: (field: 'values' | 'languages' | 'criteria', item: string, max?: number) => void;
}

const MAX_LANGUAGES = 5;

export const StepLanguages: React.FC<StepLanguagesProps> = ({ languages, toggleList }) => {
  const { data: libLanguages, isLoading } = useLanguages();

  const allOptions = useMemo(() => {
    const seen = new Set<string>();
    return (libLanguages ?? [])
      .map((l) => ({ value: l.native, label: l.native, native: l.name }))
      .filter((o) => {
        if (!o.value || seen.has(o.value)) return false;
        seen.add(o.value);
        return true;
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  }, [libLanguages]);

  return (
    <div className="space-y-8">
      <div className="text-center md:text-left">
        <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold uppercase rounded-full tracking-wider">Langues</span>
        <h2 className="text-2xl sm:text-3xl font-black mt-3 text-zinc-900 dark:text-white">Quelles langues parlez-vous ?</h2>
        <p className="text-sm text-zinc-500 mt-2">Recherchez et sélectionnez toutes les langues que vous maîtrisez pour communiquer avec vos futurs compagnons.</p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Vos langues
          </label>
          <span className={`text-xs font-bold ${languages.length >= MAX_LANGUAGES ? 'text-primary' : 'text-zinc-400'}`}>
            {languages.length}/{MAX_LANGUAGES}
          </span>
        </div>
        <div className="relative">
          <SearchableSelect
            options={allOptions}
            value={languages}
            onChange={(value) => {
              const list = value as string[];
              const added = list.find((l) => !languages.includes(l));
              const removed = languages.find((l) => !list.includes(l));
              if (added) toggleList('languages', added, MAX_LANGUAGES);
              if (removed) toggleList('languages', removed, MAX_LANGUAGES);
            }}
            placeholder="Recherchez une langue..."
            multiple
            max={MAX_LANGUAGES}
            minQueryLength={2}
            defaultOptions={POPULAR_LANGUAGES}
            loading={isLoading}
            inputClassName="p-5"
          />
          <p className="mt-2 text-xs text-zinc-400 font-semibold px-1">
            Choisissez entre 1 et {MAX_LANGUAGES} langues. La liste reste ouverte pendant la sélection.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase text-zinc-400 tracking-wider">Langues populaires</h3>
        <div className="flex flex-wrap gap-2">
          {POPULAR_LANGUAGES.map(({ value }) => {
            const selected = languages.includes(value);
            const blocked = !selected && languages.length >= MAX_LANGUAGES;
            return (
              <button
                key={value}
                type="button"
                disabled={blocked}
                onClick={() => toggleList('languages', value, MAX_LANGUAGES)}
                className={`px-4 py-2 border rounded-full text-sm font-bold transition-all ${
                  blocked
                    ? 'opacity-40 cursor-not-allowed border-zinc-200 bg-white text-zinc-400'
                    : selected
                      ? 'border-primary bg-primary text-white cursor-pointer'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 cursor-pointer'
                }`}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
