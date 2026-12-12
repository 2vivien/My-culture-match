import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import type { CountryScore, Cup, LeaderboardMode } from '@/src/services/flagWar';
import { formatCountdown } from './format';
import { LeaderboardLists } from './LeaderboardLists';
import { ModalShell } from './ModalShell';

interface Props {
  countries: CountryScore[]; playerIso: string; cup: Cup | null; now: number;
  onClose: () => void; onSelectCountry: (iso: string) => void;
}

export function LeaderboardModal(p: Props) {
  const [mode, setMode] = useState<LeaderboardMode>('weekly');
  const [pane, setPane] = useState<'top' | 'around'>('top');

  return (
    <ModalShell title="Classement" onClose={p.onClose} wide>
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#263750] bg-[#0B1220] p-1">
          {([['weekly', 'Coupe hebdo'], ['lifetime', 'À vie (cumulé)']] as [LeaderboardMode, string][]).map(([m, label]) => (
            <button key={m} type="button" onClick={() => setMode(m)}
              className={`rounded-md py-2 text-xs font-bold sm:text-sm ${mode === m ? 'bg-[#16233A] text-[#F2C14E]' : 'text-[#9AA9BE]'}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 md:hidden">
          {([['top', 'Top mondial'], ['around', 'Autour de ton pays']] as const).map(([v, label]) => (
            <button key={v} type="button" onClick={() => setPane(v)}
              className={`rounded-md py-1.5 text-xs font-bold ${pane === v ? 'bg-[#16233A] text-[#EEF3FA]' : 'text-[#9AA9BE]'}`}>{label}</button>
          ))}
        </div>
      </div>
      <LeaderboardLists countries={p.countries} playerIso={p.playerIso} mode={mode} pane={pane} onSelectCountry={p.onSelectCountry} />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#263750] px-4 py-3 text-xs text-[#9AA9BE]">
        <span>Fin de la coupe : <strong className="tabular-nums text-[#EEF3FA]">{p.cup ? formatCountdown(p.cup.endsAt - p.now) : '—'}</strong></span>
        <button type="button" onClick={() => { p.onClose(); p.onSelectCountry(p.playerIso); }}
          className="flex items-center gap-1.5 rounded-lg border border-[#2A5A7A] bg-[#16233A] px-3 py-1.5 font-bold text-[#7DD3FC]">
          <Crosshair className="h-3.5 w-3.5" aria-hidden="true" /> Centrer sur mon pays
        </button>
      </div>
    </ModalShell>
  );
}
