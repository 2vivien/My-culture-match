import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Info, X } from 'lucide-react';
import { useCardImpression } from '@/src/hooks/useCardImpression';
import { trackLoveImpression } from '@/src/lib/loveImpressions';
import type { LoveSearchResult } from '@/src/types/love';

interface MatchCardProps { match: LoveSearchResult; snapshotId?: string; liked: boolean; onLike: () => void; onPass: () => void; onProfile: () => void }

export const MatchCard: React.FC<MatchCardProps> = ({ match, snapshotId, liked, onLike, onPass, onProfile: openProfile }) => {
  // #350-b : rendu au montage, vue à 50 % pendant 1 s, ouverture de fiche ; le rang est revérifié côté serveur.
  const impressionRef = useCardImpression<HTMLElement>(snapshotId, match.id, match.rank);
  const [showInfo, setShowInfo] = useState(false);
  const onProfile = () => { if (snapshotId) trackLoveImpression(snapshotId, match.id, 'profile_open', match.rank); openProfile(); };
  const firstName = match.name?.split(' ')[0] ?? match.name;
  return (
    <motion.article ref={impressionRef} data-testid="love-match-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="overflow-hidden rounded-[10px] border border-app-border bg-app-card shadow-sm">
      <div className="flex items-center gap-3 p-3 sm:p-4">
        <button type="button" onClick={onProfile} aria-label={`Voir le profil de ${match.name}`} className="relative shrink-0 cursor-pointer">
          {match.avatar ? <img src={match.avatar} alt={match.name} className="h-14 w-14 rounded-full object-cover" /> : <span className="flex h-14 w-14 items-center justify-center rounded-full bg-app-muted text-xl font-semibold text-app-text">{match.name?.charAt(0)}</span>}
          <span aria-hidden="true" className="absolute -bottom-1 -right-1 text-base leading-none">{match.flag}</span>
        </button>
        <button type="button" onClick={onProfile} className="min-w-0 flex-1 cursor-pointer text-left">
          <span className="block truncate text-base font-bold text-app-text">{match.name}, {match.age}</span>
          <span className="block text-xs text-app-gray">{match.matchScore} % de compatibilité{match.online ? ' · En ligne' : ''}</span>
          <span className="block truncate text-xs text-app-gray">{match.country || 'International'}{match.languages && match.languages.length > 0 ? ` · ${match.languages.join(', ')}` : ''}</span>
        </button>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setShowInfo((v) => !v)} aria-expanded={showInfo} aria-label={`Pourquoi je propose ${firstName}`} title="Pourquoi cette personne" className="flex h-10 w-10 items-center justify-center rounded-full bg-app-muted text-app-text hover:bg-app-border"><Info className="h-5 w-5" /></button>
          <button type="button" onClick={onPass} aria-label={`Passer ${firstName}`} title="Passer" className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600 hover:bg-red-200"><X className="h-5 w-5" /></button>
          <button type="button" onClick={onLike} disabled={liked} aria-pressed={liked} aria-label={liked ? `Requête envoyée à ${firstName}` : `Aimer ${firstName}`} title={liked ? 'Requête envoyée' : 'Aimer'} className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"><Check className="h-5 w-5" /></button>
        </div>
      </div>
      {showInfo && (
        <div className="space-y-3 border-t border-app-border px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wider text-app-gray">Pourquoi je te propose {firstName}</p>
          <p className="text-sm text-app-gray">{match.about || 'Profil culturellement ouvert et disponible pour faire connaissance.'}</p>
          <ul className="space-y-1.5">{match.reasons.slice(0, 3).map((reason) => <li key={reason} className="flex items-start gap-2 text-xs text-app-text"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{reason}</li>)}</ul>
          <div className="space-y-1.5">{[['Valeurs', match.breakdown.values], ['Culture', match.breakdown.culture], ['Intérêts', match.breakdown.interests]].map(([label, value]) => <div key={label as string} className="flex items-center gap-2 text-xs"><span className="w-16 shrink-0 text-app-gray">{label}</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-app-muted"><span className="block h-full rounded-full bg-[#e77259]" style={{ width: `${value}%` }} /></span><span className="w-9 shrink-0 text-right font-semibold text-app-text">{value}%</span></div>)}</div>
        </div>
      )}
    </motion.article>
  );
};
