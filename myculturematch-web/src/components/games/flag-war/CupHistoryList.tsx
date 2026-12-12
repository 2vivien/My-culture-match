import { Trophy } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { CupResult } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

export function CupHistoryList({ history, onSimulateEnd }: { history: CupResult[]; onSimulateEnd: () => void }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#9AA9BE]">
          <Trophy className="h-3.5 w-3.5 text-[#F2C14E]" aria-hidden="true" /> Palmarès des coupes passées
        </h3>
        <button type="button" onClick={onSimulateEnd} className="text-[11px] font-bold text-[#F2C14E] hover:underline">
          Simuler la fin de coupe
        </button>
      </div>
      <ul className="space-y-1.5 text-xs">
        {history.map((c) => (
          <li key={c.cupId} className="flex items-center justify-between rounded-lg border border-[#263750] bg-[#16233A] px-3 py-2.5">
            <span className="font-bold text-[#EEF3FA]">{c.name}</span>
            <span className="flex items-center gap-1 tabular-nums text-[#9AA9BE]">
              {c.podium.map((step, i) => (
                <span key={step.iso} className="flex items-center gap-0.5">
                  <span className="font-bold text-[#F2C14E]">#{i + 1}</span>
                  <CountryFlag iso={step.iso} className="text-xs" /> {step.name} ({formatNumber(step.weekly)})
                </span>
              ))}
              <span className="ml-1">· ton pays n°{c.playerRank}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
