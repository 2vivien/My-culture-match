import { Flame } from 'lucide-react';
import { formatNumber, gapToOvertake, sortCountries } from '@/src/services/flagWar';
import type { CountryScore, LeaderboardMode } from '@/src/services/flagWar';
import { RankingRow } from './RankingRow';

interface ListsProps {
  countries: CountryScore[]; playerIso: string; mode: LeaderboardMode; pane: 'top' | 'around';
  onSelectCountry: (iso: string) => void;
}

export function LeaderboardLists(p: ListsProps) {
  const sorted = sortCountries(p.countries, p.mode);
  const scoreOf = (c: CountryScore) => (p.mode === 'weekly' ? c.weekly : c.lifetime);
  const toEntry = (c: CountryScore) => ({
    rank: sorted.findIndex((x) => x.iso === c.iso) + 1, country: c, score: scoreOf(c), isPlayer: c.iso === p.playerIso,
  });
  const pIdx = sorted.findIndex((c) => c.iso === p.playerIso);
  const around = sorted.slice(Math.max(0, pIdx - 2), pIdx + 3);
  const above = pIdx > 0 ? sorted[pIdx - 1] : undefined;
  const player = sorted[pIdx];

  return (
    <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto flagwar-scroll p-4 md:grid-cols-2">
      <div className={`${p.pane === 'around' ? 'hidden' : 'flex'} flex-col gap-1.5 md:flex`}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#9AA9BE]">Top mondial</h3>
        {sorted.slice(0, 8).map((c) => <RankingRow key={c.iso} entry={toEntry(c)} showTrend onSelect={p.onSelectCountry} />)}
      </div>
      <div className={`${p.pane === 'top' ? 'hidden' : 'flex'} flex-col gap-1.5 md:flex`}>
        <h3 className="text-xs font-bold uppercase tracking-wide text-[#9AA9BE]">Autour de ton pays</h3>
        {around.map((c) => <RankingRow key={c.iso} entry={toEntry(c)} onSelect={p.onSelectCountry} />)}
        {player && above && (
          <p className="flex items-center gap-1.5 rounded-md bg-[#2B1A08] px-2.5 py-1.5 text-[11px] font-bold tabular-nums text-[#F5A35C]">
            <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            À {formatNumber(gapToOvertake(scoreOf(above), scoreOf(player)))} drapeaux du n°{pIdx} ({above.name})
          </p>
        )}
      </div>
    </div>
  );
}
