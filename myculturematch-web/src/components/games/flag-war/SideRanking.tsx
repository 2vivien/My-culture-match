import { useState } from 'react';
import type { CountryScore, SidebarTab } from '@/src/services/flagWar';
import { RankingRow } from './RankingRow';
import { sidebarRows } from './sidebarRows';

const TABS: { id: SidebarTab; label: string }[] = [
  { id: 'global', label: 'Mondial' }, { id: 'regional', label: 'Régional' }, { id: 'rivals', label: 'Rivaux' },
];

export function SideRanking({ countries, playerIso, onSelectCountry, onOpenLeaderboard }: {
  countries: CountryScore[]; playerIso: string;
  onSelectCountry: (iso: string) => void; onOpenLeaderboard: () => void;
}) {
  const [tab, setTab] = useState<SidebarTab>('global');
  const rows = sidebarRows(countries, playerIso, tab);

  return (
    <div className="flex min-h-0 flex-1 flex-col p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wide text-[#9AA9BE]">Classement en direct</h2>
        <button type="button" onClick={onOpenLeaderboard} className="text-[11px] font-bold text-[#7DD3FC] hover:underline">
          Voir tout
        </button>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-1 rounded-lg border border-[#263750] bg-[#0B1220] p-1" role="tablist" aria-label="Type de classement">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`rounded-md py-1.5 text-xs font-bold ${tab === t.id ? 'bg-[#16233A] text-[#EEF3FA]' : 'text-[#9AA9BE]'}`}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto flagwar-scroll pr-1">
        {rows.map((r, i) => (r === 'separator'
          ? <p key={`sep-${i}`} className="py-0.5 text-center text-[10px] tracking-widest text-[#9AA9BE]">•••</p>
          : <RankingRow key={r.country.iso} entry={r} onSelect={onSelectCountry} />))}
      </div>
    </div>
  );
}
