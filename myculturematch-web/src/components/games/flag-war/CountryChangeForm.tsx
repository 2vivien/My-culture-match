import { useState } from 'react';
import type { CountryScore, PlayerMe } from '@/src/services/flagWar';

export function CountryChangeForm({ me, countries, onChangeCountry, onDone }: {
  me: PlayerMe; countries: CountryScore[];
  onChangeCountry: (iso: string) => boolean; onDone: () => void;
}) {
  const [selectedIso, setSelectedIso] = useState(countries.find((c) => c.iso !== me.countryIso)?.iso ?? 'FR');
  return (
    <div className="space-y-2.5 border-t border-[#263750] pt-3">
      <p className="text-xs font-semibold text-[#F5A35C]">
        Attention : un seul changement sur toute la saison. Tes points restent sur ton ancien pays, sans transfert.
      </p>
      <div className="flex items-center gap-2">
        <select value={selectedIso} onChange={(e) => setSelectedIso(e.target.value)} aria-label="Nouveau pays"
          className="flex-1 rounded-lg border border-[#263750] bg-[#0B1220] px-3 py-2 text-xs text-[#EEF3FA]">
          {countries.filter((c) => c.iso !== me.countryIso).map((c) => (
            <option key={c.iso} value={c.iso}>{c.name} ({c.iso})</option>
          ))}
        </select>
        <button type="button" onClick={() => { if (onChangeCountry(selectedIso)) onDone(); }}
          className="rounded-lg bg-[#E8A33D] px-4 py-2 text-xs font-black text-[#111C2E]">
          Confirmer le changement
        </button>
      </div>
    </div>
  );
}
