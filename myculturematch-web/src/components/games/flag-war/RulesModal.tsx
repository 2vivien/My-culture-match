import { Clock, Crosshair, Scale, Zap } from 'lucide-react';
import type { CountryScore, CupResult, PlayerMe } from '@/src/services/flagWar';
import { CountryLockPanel } from './CountryLockPanel';
import { CupHistoryList } from './CupHistoryList';
import { ModalShell } from './ModalShell';

const RULES = [
  { icon: Clock, title: 'Recharge horaire', text: '+5 drapeaux chaque heure, plafond strict de 25 en réserve.', color: 'text-[#7DD3FC]' },
  { icon: Crosshair, title: 'Série de 4', text: 'Quatre poses valides espacées d’au moins 0,7 s offrent +2 bonus (une seule fois).', color: 'text-[#7FD6AE]' },
  { icon: Zap, title: 'Drapeaux Flash (+3)', text: 'Temporaires : expirent après 15 min sans activité sur le pays, retirés des deux scores.', color: 'text-[#F5A35C]' },
  { icon: Scale, title: 'Équité, zéro bot', text: 'Classement mondial brut sans compensation, aucun bot, max 3 Grands Drapeaux achetés/heure.', color: 'text-[#F2C14E]' },
];

interface RulesProps {
  me: PlayerMe; countries: CountryScore[]; history: CupResult[];
  onClose: () => void; onChangeCountry: (iso: string) => boolean; onSimulateEnd: () => void;
}

export function RulesModal(p: RulesProps) {
  return (
    <ModalShell title="Règles, pays & palmarès" onClose={p.onClose} wide>
      <div className="space-y-5 overflow-y-auto flagwar-scroll p-4 text-xs sm:text-sm">
        <CountryLockPanel me={p.me} countries={p.countries} onChangeCountry={p.onChangeCountry} />
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#9AA9BE]">Règles de la bataille</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {RULES.map((r) => {
              const Icon = r.icon;
              return (
                <div key={r.title} className="rounded-lg border border-[#263750] bg-[#16233A] p-3">
                  <p className={`flex items-center gap-1.5 font-bold ${r.color}`}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {r.title}
                  </p>
                  <p className="mt-1 text-[#9AA9BE]">{r.text}</p>
                </div>
              );
            })}
          </div>
          <p className="text-[#9AA9BE]">
            Rythme quotidien : bonus de fidélité (montant non encore fixé dans la spécification) et coffre après 4 heures
            distinctes (+5 standards, +1 Flash, une fois par jour). Cosmétiques : 100 % visuels, 0 point.
          </p>
        </section>
        <CupHistoryList history={p.history} onSimulateEnd={p.onSimulateEnd} />
      </div>
    </ModalShell>
  );
}
