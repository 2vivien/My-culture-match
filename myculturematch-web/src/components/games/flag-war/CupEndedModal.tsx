import { Trophy } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { CountryScore } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';
import { ModalShell } from './ModalShell';

interface CupEndedProps {
  cupName: string; podium: CountryScore[]; player: CountryScore | null; playerRank: number;
  sessionContribution: number; onClose: () => void; onStartNewCup: () => void;
}

export function CupEndedModal(p: CupEndedProps) {
  return (
    <ModalShell title={`Podium final — ${p.cupName}`} onClose={p.onClose}>
      <div className="space-y-4 p-4">
        <p className="flex items-center justify-center gap-1.5 text-xs font-black uppercase tracking-wide text-[#F2C14E]">
          <Trophy className="h-4 w-4" aria-hidden="true" /> Coupe hebdomadaire terminée
        </p>
        <div className="grid grid-cols-3 gap-2">
          {p.podium.map((c, i) => (
            <div key={c.iso} className={`flex flex-col items-center rounded-lg border bg-[#16233A] p-3 ${i === 0 ? 'border-[#8A6414]' : 'border-[#263750]'}`}>
              <span className="text-xs font-black tabular-nums text-[#F2C14E]">#{i + 1}</span>
              <CountryFlag iso={c.iso} className="my-1.5 text-2xl" />
              <span className="w-full truncate text-center text-xs font-bold text-[#EEF3FA]">{c.name}</span>
              <span className="text-[11px] font-black tabular-nums text-[#F2C14E]">{formatNumber(c.weekly)}</span>
            </div>
          ))}
        </div>
        <div className="space-y-2 rounded-lg border border-[#8A6414] bg-[#16233A] p-4 text-left">
          <p className="text-xs font-bold uppercase text-[#9AA9BE]">Bilan de ton pays</p>
          <div className="flex items-center justify-between">
            <span className="text-base font-black text-[#EEF3FA]">{p.player?.name}</span>
            <span className="font-black tabular-nums text-[#F2C14E]">n°{p.playerRank} mondial</span>
          </div>
          <div className="flex items-center justify-between border-t border-[#263750] pt-1 text-xs tabular-nums text-[#9AA9BE]">
            <span>Total semaine : <strong className="text-[#EEF3FA]">{p.player ? formatNumber(p.player.weekly) : '—'}</strong></span>
            <span>Ton apport : <strong className="text-[#7DD3FC]">+{formatNumber(p.sessionContribution)}</strong></span>
          </div>
        </div>
        <p className="text-center text-xs text-[#9AA9BE]">
          Les scores hebdomadaires repartent intégralement à zéro. Ton score <strong className="text-[#EEF3FA]">À vie</strong> est conservé.
        </p>
        <button type="button" onClick={p.onStartNewCup}
          className="w-full rounded-lg bg-[#E8A33D] py-3 text-sm font-black text-[#111C2E]">
          Démarrer la nouvelle coupe
        </button>
      </div>
    </ModalShell>
  );
}
