import { Crosshair, Share2, ShoppingBag, Trophy } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

interface DockProps {
  player: CountryScore | null; playerRank: number;
  onOpenShop: () => void; onOpenShare: () => void; onOpenLeaderboard: () => void; onCenterPlayer: () => void;
}

const btn = 'flex items-center gap-1 rounded-lg border border-[#263750] bg-[#16233A] px-2.5 py-1.5 text-xs font-bold text-[#EEF3FA]';

export function DockBar(p: DockProps) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-[#263750] pt-1.5">
      <button type="button" onClick={p.onOpenShop} className={btn}>
        <ShoppingBag className="h-3.5 w-3.5 text-[#F2C14E]" aria-hidden="true" /> Boutique
      </button>
      <button type="button" onClick={p.onCenterPlayer}
        className="flex max-w-xs flex-1 items-center justify-center gap-2 truncate rounded-lg border border-[#8A6414] bg-[#0B1220] px-2.5 py-1.5 text-xs font-bold text-[#EEF3FA]">
        {p.player && <CountryFlag iso={p.player.iso} className="text-xs" />}
        <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#F2C14E]" aria-hidden="true" />
        <span className="truncate tabular-nums">Ton pays : n°{p.playerRank} · {p.player ? formatNumber(p.player.weekly) : '—'}</span>
      </button>
      <div className="flex items-center gap-1.5">
        <button type="button" onClick={p.onOpenShare} className={btn}>
          <Share2 className="h-3.5 w-3.5 text-[#7DD3FC]" aria-hidden="true" /> <span className="hidden sm:inline">Partager</span>
        </button>
        <button type="button" onClick={p.onOpenLeaderboard} className={btn}>
          <Trophy className="h-3.5 w-3.5 text-[#F2C14E]" aria-hidden="true" /> <span className="hidden sm:inline">Classement</span>
        </button>
      </div>
    </div>
  );
}
