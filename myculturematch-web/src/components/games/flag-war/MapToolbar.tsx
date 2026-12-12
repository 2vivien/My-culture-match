import { Gift, Zap } from 'lucide-react';
import type { CountryScore, DailyState } from '@/src/services/flagWar';
import { CountrySearch } from './CountrySearch';
import { formatClock } from './format';

interface ToolbarProps {
  countries: CountryScore[]; player: CountryScore | null; daily: DailyState; now: number;
  onSelectCountry: (iso: string) => void; onClaimChest: () => void;
}

export function MapToolbar(p: ToolbarProps) {
  const flashLeft = p.player && p.player.flashPts > 0 && p.player.flashExpiresAt > p.now ? p.player.flashExpiresAt - p.now : 0;
  const chestReady = !p.daily.chestClaimed && p.daily.distinctHours.length >= 4;

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-wrap items-start gap-2 lg:right-auto">
      <CountrySearch countries={p.countries} onSelectCountry={p.onSelectCountry} />
      {flashLeft > 0 && p.player && (
        <span className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border border-[#8A4A14] bg-[#2B1A08] px-3 py-1.5 text-xs font-bold text-[#F5A35C]">
          <Zap className="h-3.5 w-3.5" aria-hidden="true" />
          +{p.player.flashPts} Flash · <span className="tabular-nums text-[#EEF3FA]">{formatClock(flashLeft)}</span>
        </span>
      )}
      <button type="button" onClick={p.onClaimChest}
        className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
          chestReady ? 'border-[#2F6B4F] bg-[#10261C] text-[#7FD6AE]' : 'border-[#263750] bg-[#111C2E] text-[#9AA9BE]'}`}>
        <Gift className="h-3.5 w-3.5" aria-hidden="true" />
        {p.daily.chestClaimed ? 'Coffre récupéré' : chestReady ? 'Coffre prêt' : `Rythme jour : ${p.daily.distinctHours.length}/4 h`}
      </button>
    </div>
  );
}
