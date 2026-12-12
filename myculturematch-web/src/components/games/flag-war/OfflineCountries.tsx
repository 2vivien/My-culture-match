import { WifiOff } from 'lucide-react';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

/** État hors-ligne propre : la carte TopoJSON n’a pas pu être chargée, le reste du jeu fonctionne. */
export function OfflineCountries({ countries, onSelectCountry }: {
  countries: CountryScore[]; onSelectCountry: (iso: string) => void;
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <WifiOff className="h-6 w-6 text-[#F2A49B]" aria-hidden="true" />
      <p className="text-sm font-semibold text-[#EEF3FA]">Carte mondiale indisponible hors ligne</p>
      <p className="max-w-sm text-xs text-[#9AA9BE]">Le TopoJSON n’a pas pu être chargé. Classement, stock et actions restent disponibles ci-dessous.</p>
      <div className="flex max-w-md flex-wrap justify-center gap-1.5">
        {countries.map((c) => (
          <button key={c.iso} type="button" onClick={() => onSelectCountry(c.iso)}
            className="flex items-center gap-1 rounded-md border border-[#263750] bg-[#16233A] px-2 py-1 text-[11px] text-[#EEF3FA]">
            <CountryFlag iso={c.iso} className="text-xs" /> {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}
