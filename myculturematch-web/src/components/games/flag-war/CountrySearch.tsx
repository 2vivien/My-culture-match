import { useState } from 'react';
import { Search } from 'lucide-react';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

/** Recherche pays par nom ou ISO — indispensable pour inspecter les micro-États (§4.4). */
export function CountrySearch({ countries, onSelectCountry }: {
  countries: CountryScore[]; onSelectCountry: (iso: string) => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const results = q ? countries.filter((c) => c.name.toLowerCase().includes(q) || c.iso.toLowerCase() === q) : [];

  return (
    <div className="pointer-events-auto relative w-52 sm:w-64">
      <label className="flex items-center gap-2 rounded-lg border border-[#263750] bg-[#111C2E] px-3 py-1.5">
        <Search className="h-3.5 w-3.5 shrink-0 text-[#9AA9BE]" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} type="text"
          placeholder="Chercher pays (ex. Bénin, MC)…"
          className="w-full bg-transparent text-xs text-[#EEF3FA] placeholder-[#9AA9BE] focus:outline-none" />
      </label>
      {q && (
        <div className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto flagwar-scroll rounded-lg border border-[#263750] bg-[#111C2E]">
          {results.length === 0 ? (
            <p className="px-3 py-2 text-xs text-[#9AA9BE]">Aucun pays trouvé</p>
          ) : results.map((c) => (
            <button key={c.iso} type="button" onClick={() => { onSelectCountry(c.iso); setQuery(''); }}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs text-[#EEF3FA] hover:bg-[#16233A]">
              <span className="flex items-center gap-2">
                <CountryFlag iso={c.iso} className="text-xs" /> {c.name}
                <span className="text-[#9AA9BE]">({c.iso})</span>
              </span>
              <span className="font-bold tabular-nums text-[#F2C14E]">{c.weekly.toLocaleString('fr-FR')}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
