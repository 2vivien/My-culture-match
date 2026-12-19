import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { formatLoveDistance } from '@/src/lib/loveChips';
import type { LoveSearchResult } from '@/src/types/love';

interface LoveInfoPopupProps { match: LoveSearchResult; onClose: () => void }

const DIMENSIONS: { label: string; key: 'values' | 'goals' | 'language' | 'culture' | 'interests' }[] = [
  { label: 'Valeurs', key: 'values' }, { label: 'Objectifs', key: 'goals' }, { label: 'Langue', key: 'language' }, { label: 'Culture', key: 'culture' }, { label: 'Intérêts', key: 'interests' },
];

/** Popup « pourquoi cette personne » : titre clair, vraies langues et vraies valeurs en commun (section déroulante), détail bref des dimensions. */
export const LoveInfoPopup: React.FC<LoveInfoPopupProps> = ({ match, onClose }) => {
  const firstName = match.name?.split(' ')[0] ?? match.name;
  const reasons = (match.reasons ?? []).filter((r) => !['Valeurs proches', 'Valeurs compatibles', 'Langue commune', 'Langues compatibles'].includes(r));
  const commonLanguages = match.sharedLanguages && match.sharedLanguages.length > 0 ? match.sharedLanguages : match.languages ?? [];
  const [commonOpen, setCommonOpen] = useState(false);
  return createPortal(
    <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" label={`Pourquoi je te propose ${firstName}`}>
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-[10px] border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-zinc-900">Pourquoi je te propose {firstName}</h2>
            <p className="mt-1 truncate text-sm font-semibold text-zinc-900">{match.name}, {match.age}</p>
            <p className="mt-1 whitespace-nowrap text-xs text-zinc-500">{match.matchScore} % d'affinité · {formatLoveDistance(match.distanceKm) ?? match.country ?? 'International'}{match.online ? ' · En ligne' : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200">×</button>
        </div>
        {match.about && <p className="mt-3 text-sm text-zinc-500">{match.about}</p>}
        <button type="button" onClick={() => setCommonOpen((open) => !open)} aria-expanded={commonOpen} className="mt-4 flex w-full items-center justify-between rounded-[8px] bg-zinc-100 px-3 py-2 text-left">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">En commun avec toi</span>
          <ChevronDown className={`h-4 w-4 shrink-0 text-zinc-700 transition-transform ${commonOpen ? 'rotate-180' : ''}`} />
        </button>
        {commonOpen && (
          <ul className="mt-2 space-y-2">
            {commonLanguages.length > 0 && <li className="flex items-start gap-2 rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />Langues en commun : {commonLanguages.join(', ')}</li>}
            {match.tribes && match.tribes.length > 0 && <li className="flex items-start gap-2 rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />Valeurs en commun : {match.tribes.join(', ')}</li>}
            {reasons.map((reason) => <li key={reason} className="flex items-start gap-2 rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />{reason}</li>)}
          </ul>
        )}
        <div className="mt-4 space-y-1.5">{DIMENSIONS.map(({ label, key }) => <div key={key} className="flex items-center gap-2 text-xs"><span className="w-16 shrink-0 text-zinc-500">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100"><span className="block h-full rounded-full bg-[#e77259]" style={{ width: `${match.breakdown[key]}%` }} /></span><span className="w-9 shrink-0 text-right font-semibold text-zinc-900">{match.breakdown[key]}%</span></div>)}</div>
      </motion.div>
    </Dialog>,
    document.body,
  );
};
