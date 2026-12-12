import type { CountryScore, FlagKind, StockState } from '@/src/services/flagWar';
import { ActionButtons } from './ActionButtons';
import { ComboCard } from './ComboCard';
import { DockBar } from './DockBar';
import { StockCard } from './StockCard';

interface DockProps {
  stock: StockState; now: number; comboStep: number; flashPacks: number; grandFlags: number;
  placing: FlagKind | null; player: CountryScore | null; playerRank: number;
  onPlace: (kind: FlagKind) => void; onOpenShop: () => void; onOpenShare: () => void;
  onOpenLeaderboard: () => void; onCenterPlayer: () => void;
}

export function ActionDock(p: DockProps) {
  return (
    <footer className="shrink-0 border-t border-[#263750] bg-[#111C2E] px-2.5 pb-2 pt-2 lg:px-4">
      <div className="mx-auto max-w-[1440px] space-y-2">
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-6 lg:col-span-2"><StockCard stock={p.stock} now={p.now} /></div>
          <div className="col-span-6 lg:order-last lg:col-span-2"><ComboCard step={p.comboStep} /></div>
          <div className="col-span-12 lg:col-span-8">
            <ActionButtons stockAvailable={p.stock.available} flashPacks={p.flashPacks} grandFlags={p.grandFlags}
              placing={p.placing} onPlace={p.onPlace} onOpenShop={p.onOpenShop} />
          </div>
        </div>
        <DockBar player={p.player} playerRank={p.playerRank} onOpenShop={p.onOpenShop}
          onOpenShare={p.onOpenShare} onOpenLeaderboard={p.onOpenLeaderboard} onCenterPlayer={p.onCenterPlayer} />
      </div>
    </footer>
  );
}
