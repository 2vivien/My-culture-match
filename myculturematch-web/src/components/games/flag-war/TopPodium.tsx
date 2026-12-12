import { Trophy } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { CountryScore, Cup } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';
import { formatCountdown } from './format';

export function TopPodium({ top3, cup, now, onOpenRules, onSelectCountry }: {
  top3: CountryScore[]; cup: Cup | null; now: number;
  onOpenRules: () => void; onSelectCountry: (iso: string) => void;
}) {
  return (
    <div className="hidden items-center gap-1.5 md:flex">
      {top3.map((c, i) => (
        <button key={c.iso} type="button" onClick={() => onSelectCountry(c.iso)}
          className="flex items-center gap-1.5 rounded-lg border border-[#263750] bg-[#16233A] px-2 py-1 text-[11px] text-[#EEF3FA]">
          <span className="font-black text-[#E8A33D]">#{i + 1}</span>
          <CountryFlag iso={c.iso} className="text-xs" />
          <span className="hidden font-semibold xl:inline">{c.name}</span>
          <span className="font-bold tabular-nums">{formatNumber(c.weekly)}</span>
        </button>
      ))}
      <button type="button" onClick={onOpenRules}
        className="flex items-center gap-1.5 rounded-lg border border-[#263750] bg-[#16233A] px-2 py-1 text-[11px] font-semibold text-[#EEF3FA]">
        <Trophy className="h-3.5 w-3.5 text-[#E8A33D]" aria-hidden="true" />
        Coupe : <span className="tabular-nums">{cup ? formatCountdown(cup.endsAt - now) : '—'}</span>
      </button>
    </div>
  );
}
