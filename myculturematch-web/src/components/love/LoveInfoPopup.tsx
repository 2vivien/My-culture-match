import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { formatLoveDistance } from '@/src/lib/loveChips';
import type { LoveSearchResult } from '@/src/types/love';

interface LoveInfoPopupProps { match: LoveSearchResult; onClose: () => void }

const DIMENSIONS: { label: string; key: 'values' | 'goals' | 'language' | 'culture' | 'interests' }[] = [
  { label: 'Valeurs', key: 'values' }, { label: 'Objectifs', key: 'goals' }, { label: 'Langue', key: 'language' }, { label: 'Culture', key: 'culture' }, { label: 'Intérêts', key: 'interests' },
];

/** Popup « pourquoi cette suggestion » : langues, valeurs et origines en commun déroulables (chaque élément sur sa propre ligne, sans icône), pourcentages toujours affichés. */
export const LoveInfoPopup: React.FC<LoveInfoPopupProps> = ({ match, onClose }) => {
  const reasons = (match.reasons ?? []).filter((r) => !['Valeurs proches', 'Valeurs compatibles', 'Langue commune', 'Langues compatibles'].includes(r) && !(match.sharedOrigin && r === 'Contexte culturel proche'));
  const originRows = match.sharedOrigin ? ([['Pays d\'origine', match.sharedOrigin.country], ['Région d\'origine', match.sharedOrigin.region], ['Ville d\'origine', match.sharedOrigin.city], ['Ethnie d\'origine', match.sharedOrigin.ethnicity]] as const).filter(([, v]) => Boolean(v)) : [];
  const commonLanguages = match.sharedLanguages && match.sharedLanguages.length > 0 ? match.sharedLanguages : match.languages ?? [];
  const [languagesOpen, setLanguagesOpen] = useState(false); const [valuesOpen, setValuesOpen] = useState(false); const [originOpen, setOriginOpen] = useState(false);
  return createPortal(
    <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" label="Pourquoi cette suggestion">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-[10px] border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-zinc-900">Pourquoi cette suggestion</h2>
            <p className="mt-1 truncate text-sm font-semibold text-zinc-900">{match.name}, {match.age}</p>
            <p className="mt-1 whitespace-nowrap text-xs text-zinc-500">{match.matchScore} % d'affinité · {formatLoveDistance(match.distanceKm) ?? match.country ?? 'International'}{match.online ? ' · En ligne' : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200">×</button>
        </div>
        {match.about && <p className="mt-3 text-sm text-zinc-500">{match.about}</p>}
        <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-zinc-500">En commun avec toi</p>
        {commonLanguages.length > 0 && <><button type="button" onClick={() => setLanguagesOpen((open) => !open)} aria-expanded={languagesOpen} className="mt-3 flex w-full items-center justify-between text-left"><span className="text-xs font-semibold text-zinc-700">Langues en commun</span><ChevronDown className={`h-4 w-4 shrink-0 text-zinc-700 transition-transform ${languagesOpen ? 'rotate-180' : ''}`} /></button>{languagesOpen && <ul className="mt-1.5 space-y-1.5">{commonLanguages.map((lang) => <li key={lang} className="rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900">{lang}</li>)}</ul>}</>}
        {match.tribes && match.tribes.length > 0 && <><button type="button" onClick={() => setValuesOpen((open) => !open)} aria-expanded={valuesOpen} className="mt-3 flex w-full items-center justify-between text-left"><span className="text-xs font-semibold text-zinc-700">Valeurs en commun</span><ChevronDown className={`h-4 w-4 shrink-0 text-zinc-700 transition-transform ${valuesOpen ? 'rotate-180' : ''}`} /></button>{valuesOpen && <ul className="mt-1.5 space-y-1.5">{match.tribes.map((value) => <li key={value} className="rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900">{value}</li>)}</ul>}</>}
        {originRows.length > 0 && <><button type="button" onClick={() => setOriginOpen((open) => !open)} aria-expanded={originOpen} className="mt-3 flex w-full items-center justify-between text-left"><span className="text-xs font-semibold text-zinc-700">Origines en commun</span><ChevronDown className={`h-4 w-4 shrink-0 text-zinc-700 transition-transform ${originOpen ? 'rotate-180' : ''}`} /></button>{originOpen && <ul className="mt-1.5 space-y-1.5">{originRows.map(([label, value]) => <li key={label} className="flex items-center justify-between rounded-[8px] bg-zinc-100 px-3 py-2 text-sm"><span className="text-zinc-500">{label}</span><span className="font-semibold text-zinc-900">{value}</span></li>)}</ul>}</>}
        {reasons.length > 0 && <ul className="mt-3 space-y-1.5">{reasons.map((reason) => <li key={reason} className="rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900">{reason}</li>)}</ul>}
        <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-zinc-500">Pourcentages d'affinité culturelle et morale</p>
        <div className="mt-3 space-y-1.5">{DIMENSIONS.map(({ label, key }) => <div key={key} className="flex items-center gap-2 text-xs"><span className="w-16 shrink-0 text-zinc-500">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100"><span className="block h-full rounded-full bg-[#e77259]" style={{ width: `${match.breakdown[key]}%` }} /></span><span className="w-9 shrink-0 text-right font-semibold text-zinc-900">{match.breakdown[key]}%</span></div>)}</div>
      </motion.div>
    </Dialog>,
    document.body,
  );
};
