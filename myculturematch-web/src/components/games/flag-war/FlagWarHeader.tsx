import { BookOpen, Flag, Wifi, WifiOff } from 'lucide-react';
import type { CountryScore, Cup } from '@/src/services/flagWar';
import { HeaderPlayerBadge } from './HeaderPlayerBadge';
import { TopPodium } from './TopPodium';

interface HeaderProps {
  top3: CountryScore[]; cup: Cup | null; now: number;
  player: CountryScore | null; playerRank: number; networkDown: boolean;
  onToggleNetwork: () => void; onOpenRules: () => void;
  onCenterPlayer: () => void; onSelectCountry: (iso: string) => void;
}

export function FlagWarHeader(p: HeaderProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[#263750] bg-[#111C2E] px-3 lg:px-5">
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8A33D] text-[#111C2E]">
          <Flag className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-base font-black tracking-tight text-[#EEF3FA]">Flag Wars</span>
        <span className="inline-flex items-center gap-1.5 rounded-md border border-[#7A3730] bg-[#2B1412] px-2 py-0.5">
          <span className="h-2 w-2 rounded-full bg-[#E5534B] motion-safe:animate-pulse" aria-hidden="true" />
          <span className="text-[10px] font-bold uppercase tracking-wide text-[#F2A49B]">En direct</span>
        </span>
      </div>

      <TopPodium top3={p.top3} cup={p.cup} now={p.now} onOpenRules={p.onOpenRules} onSelectCountry={p.onSelectCountry} />

      <div className="flex items-center gap-2">
        {p.player && <HeaderPlayerBadge player={p.player} playerRank={p.playerRank} onCenterPlayer={p.onCenterPlayer} />}
        <button type="button" onClick={p.onToggleNetwork}
          title={p.networkDown ? 'Rétablir la connexion (mock)' : 'Simuler une coupure réseau (mock)'}
          aria-label={p.networkDown ? 'Rétablir la connexion' : 'Simuler une coupure réseau'}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#263750] bg-[#16233A] text-[#9AA9BE]">
          {p.networkDown ? <WifiOff className="h-4 w-4 text-[#F2A49B]" /> : <Wifi className="h-4 w-4" />}
        </button>
        <button type="button" onClick={p.onOpenRules} aria-label="Règles, pays et palmarès"
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#263750] bg-[#16233A] text-[#9AA9BE]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
