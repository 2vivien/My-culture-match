import { Crown, Zap } from 'lucide-react';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

interface BadgesProps {
  countries: CountryScore[]; playerIso: string; goldenMastEquipped: boolean; zoomK: number; now: number;
  project: (lon: number, lat: number) => [number, number] | null;
  onSelectCountry: (iso: string) => void;
}

/** Un seul badge par pays (§4.3), filtré par niveau de zoom pour éviter la surcharge. */
export function MapBadges(p: BadgesProps) {
  const sorted = [...p.countries].sort((a, b) => b.weekly - a.weekly);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {sorted.map((c, idx) => {
        const rank = idx + 1;
        const isPlayer = c.iso === p.playerIso;
        const hasFlash = c.flashPts > 0 && c.flashExpiresAt > p.now;
        if (!isPlayer && rank > 3 && !hasFlash && p.zoomK < 2.2 && rank > 12) return null;
        const pt = p.project(c.lon, c.lat);
        if (!pt) return null;
        return (
          <button key={c.iso} type="button" onClick={() => p.onSelectCountry(c.iso)}
            style={{ left: pt[0], top: pt[1] }}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
              isPlayer ? 'border-[#E8A33D] bg-[#111C2E] text-[#F2C14E]' : 'border-[#263750] bg-[#111C2E]/90 text-[#EEF3FA]'}`}>
            {isPlayer && p.goldenMastEquipped && <Crown className="h-3 w-3 text-[#E8A33D]" aria-hidden="true" />}
            <span>#{rank}</span>
            <CountryFlag iso={c.iso} className="text-[11px]" />
            {hasFlash && <Zap className="h-3 w-3 text-[#F97316]" aria-hidden="true" />}
            <span className="sr-only">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}
