import { useState } from 'react';
import { Lock } from 'lucide-react';
import type { CountryScore, PlayerMe } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';
import { CountryChangeForm } from './CountryChangeForm';

interface LockProps {
  me: PlayerMe; countries: CountryScore[]; onChangeCountry: (iso: string) => boolean;
}

export function CountryLockPanel(p: LockProps) {
  const [open, setOpen] = useState(false);
  const current = p.countries.find((c) => c.iso === p.me.countryIso);
  const lockedDate = new Date(p.me.lockedUntil).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <section className="space-y-3 rounded-lg border border-[#8A6414] bg-[#16233A] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#F2C14E]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Ton pays verrouillé ({p.me.season})
        </h3>
        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${p.me.seasonChangeUsed ? 'bg-[#2B1412] text-[#F2A49B]' : 'bg-[#10261C] text-[#7FD6AE]'}`}>
          {p.me.seasonChangeUsed ? 'Changement utilisé' : '1 changement disponible'}
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-3">
          {current && <CountryFlag iso={current.iso} className="text-3xl" />}
          <span>
            <span className="block text-base font-black text-[#EEF3FA]">{current?.name} ({p.me.countryIso})</span>
            <span className="block text-xs text-[#9AA9BE]">Verrouillé jusqu’au {lockedDate} · pays initial : {p.me.initialCountryIso}</span>
          </span>
        </span>
        {!p.me.seasonChangeUsed && (
          <button type="button" onClick={() => setOpen((v) => !v)}
            className="rounded-lg border border-[#263750] bg-[#0B1220] px-3 py-1.5 text-xs font-bold text-[#EEF3FA]">
            Changement exceptionnel
          </button>
        )}
      </div>
      {open && !p.me.seasonChangeUsed && (
        <CountryChangeForm me={p.me} countries={p.countries} onChangeCountry={p.onChangeCountry} onDone={() => setOpen(false)} />
      )}
    </section>
  );
}
