import { Flame } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';

export function RivalBubble({ gap, aboveName, playerRank, playerName }: {
  gap: number; aboveName: string | null; playerRank: number; playerName: string;
}) {
  return (
    <div className="pointer-events-none absolute bottom-12 left-1/2 z-20 w-max max-w-[92vw] -translate-x-1/2 lg:bottom-4">
      <p className="flex items-center gap-2 rounded-lg border border-[#8A6414] bg-[#111C2E] px-3.5 py-1.5 text-xs font-bold text-[#EEF3FA] sm:text-[13px]">
        <Flame className="h-4 w-4 shrink-0 text-[#F97316]" aria-hidden="true" />
        {aboveName ? (
          <span>
            À <span className="font-black tabular-nums text-[#F2C14E]">{formatNumber(gap)}</span> drapeau{gap > 1 ? 'x' : ''} du n°{playerRank - 1} ({aboveName})
          </span>
        ) : (
          <span>{playerName} est n°1 mondial</span>
        )}
      </p>
    </div>
  );
}
