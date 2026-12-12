import { formatNumber } from '@/src/services/flagWar';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

export function HeaderPlayerBadge({ player, playerRank, onCenterPlayer }: {
  player: CountryScore; playerRank: number; onCenterPlayer: () => void;
}) {
  return (
    <button type="button" onClick={onCenterPlayer}
      className="flex items-center gap-2 rounded-lg border border-[#8A6414] bg-[#16233A] px-2 py-1">
      <CountryFlag iso={player.iso} className="text-sm" />
      <span className="text-left leading-tight">
        <span className="block text-xs font-bold tabular-nums text-[#F2C14E]">{formatNumber(player.weekly)}</span>
        <span className="block text-[10px] tabular-nums text-[#9AA9BE]">#{playerRank} mondial</span>
      </span>
    </button>
  );
}
