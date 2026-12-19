import React from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { formatLoveDistance } from '@/src/lib/loveChips';
import type { LoveSearchResult } from '@/src/types/love';

interface LoveInfoPopupProps { match: LoveSearchResult; onClose: () => void }

const DIMENSIONS: { label: string; key: 'values' | 'goals' | 'language' | 'culture' | 'interests' }[] = [
  { label: 'Valeurs', key: 'values' }, { label: 'Objectifs', key: 'goals' }, { label: 'Langue', key: 'language' },
  { label: 'Culture', key: 'culture' }, { label: 'Intérêts', key: 'interests' },
];
const lowerFirst = (text: string) => (text ? text.charAt(0).toLowerCase() + text.slice(1) : text);

/** Popup « pourquoi cette personne » : en commun avec toi (dont les langues),
 * détail bref des dimensions, petit texte de l'IA en bas. Aucun détail sensible. */
export const LoveInfoPopup: React.FC<LoveInfoPopupProps> = ({ match, onClose }) => {
  const firstName = match.name?.split(' ')[0] ?? match.name;
  const reasons = match.reasons ?? [];
  const top = DIMENSIONS.reduce((best, d) => (match.breakdown[d.key] > match.breakdown[best.key] ? d : best), DIMENSIONS[0]);
  const brief = reasons.length > 0
    ? `En bref : ${reasons[0]}${reasons[1] ? ` et ${lowerFirst(reasons[1])}` : ''} - c'est pour ça que je te propose ${firstName}. À toi de décider.`
    : `En bref : votre point fort commun, c'est ${top.label.toLowerCase()} (${match.breakdown[top.key]} %). C'est pour ça que je te propose ${firstName}. À toi de décider.`;
  return createPortal(
    <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" label={`Pourquoi je propose ${firstName}`}>
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-[10px] border border-zinc-200 bg-white p-5 text-zinc-900 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Pourquoi je te propose {firstName}</p>
            <h2 className="mt-1 truncate text-lg font-bold text-zinc-900">{match.name}, {match.age}</h2>
            <p className="mt-1 whitespace-nowrap text-xs text-zinc-500">{match.matchScore} % d'affinité · {formatLoveDistance(match.distanceKm) ?? match.country ?? 'International'}{match.online ? ' · En ligne' : ''}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200">×</button>
        </div>
        {match.about && <p className="mt-3 text-sm text-zinc-500">{match.about}</p>}
        <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-zinc-500">En commun avec toi</p>
        <ul className="mt-2 space-y-2">
          {match.languages && match.languages.length > 0 && <li className="flex items-start gap-2 rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />Langues parlées : {match.languages.join(', ')}</li>}
          {reasons.map((reason) => <li key={reason} className="flex items-start gap-2 rounded-[8px] bg-zinc-100 px-3 py-2 text-sm text-zinc-900"><Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0095F6]" />{reason}</li>)}
        </ul>
        <div className="mt-4 space-y-1.5">{DIMENSIONS.map(({ label, key }) => <div key={key} className="flex items-center gap-2 text-xs"><span className="w-16 shrink-0 text-zinc-500">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100"><span className="block h-full rounded-full bg-[#e77259]" style={{ width: `${match.breakdown[key]}%` }} /></span><span className="w-9 shrink-0 text-right font-semibold text-zinc-900">{match.breakdown[key]}%</span></div>)}</div>
        <p className="mt-4 border-t border-zinc-200 pt-3 text-sm leading-relaxed text-zinc-900">{brief}</p>
      </motion.div>
    </Dialog>,
    document.body,
  );
};
