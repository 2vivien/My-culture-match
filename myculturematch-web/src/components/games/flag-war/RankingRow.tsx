import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { LeaderboardEntry } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

export function RankingRow({ entry, onSelect, showTrend = false }: {
  key?: string; entry: LeaderboardEntry; onSelect?: (iso: string) => void; showTrend?: boolean;
}) {
  const c = entry.country;
  const TrendIcon = c.trend === 'up' ? TrendingUp : c.trend === 'down' ? TrendingDown : Minus;
  const trendColor = c.trend === 'up' ? 'text-[#7FD6AE]' : c.trend === 'down' ? 'text-[#F2A49B]' : 'text-[#9AA9BE]';
  return (
    <button type="button" onClick={onSelect ? () => onSelect(c.iso) : undefined}
      className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left ${
        entry.isPlayer ? 'border-[#8A6414] bg-[#16233A]' : 'border-[#263750] bg-[#0B182C]'}`}>
      <span className="flex min-w-0 items-center gap-2">
        <span className={`w-7 shrink-0 text-xs font-black tabular-nums ${entry.isPlayer ? 'text-[#F2C14E]' : 'text-[#9AA9BE]'}`}>#{entry.rank}</span>
        <CountryFlag iso={c.iso} className="text-sm" />
        <span className={`truncate text-xs font-bold ${entry.isPlayer ? 'text-[#F2C14E]' : 'text-[#EEF3FA]'}`}>
          {c.name}{entry.isPlayer ? ' (Toi)' : ''}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-black tabular-nums text-[#EEF3FA]">
        {formatNumber(entry.score)}
        {showTrend && <TrendIcon className={`h-3.5 w-3.5 ${trendColor}`} aria-hidden="true" />}
      </span>
    </button>
  );
}
