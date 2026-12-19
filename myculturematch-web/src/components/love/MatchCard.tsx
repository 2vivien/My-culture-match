import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { useCardImpression } from '@/src/hooks/useCardImpression';
import { trackLoveImpression } from '@/src/lib/loveImpressions';
import { formatLoveDistance } from '@/src/lib/loveChips';
import { flagCode } from '@/src/pages/LoveRequestsPage';
import type { LoveSearchResult } from '@/src/types/love';
import { LoveInfoPopup } from './LoveInfoPopup';

interface MatchCardProps { match: LoveSearchResult; snapshotId?: string; liked: boolean; onLike: () => void; onPass: () => void; onProfile: () => void }

/** Carte horizontale sur le patron des demandes reçues : avatar cloud avec drapeau,
 * nom + âge, score d'affinité sur une ligne, info en popup, passer, demande de match. */
export const MatchCard: React.FC<MatchCardProps> = ({ match, snapshotId, liked, onLike, onPass, onProfile: openProfile }) => {
  // #350-b : rendu au montage, vue à 50 % pendant 1 s, ouverture de fiche ; le rang est revérifié côté serveur.
  const impressionRef = useCardImpression<HTMLElement>(snapshotId, match.id, match.rank);
  const [showPopup, setShowPopup] = useState(false);
  const onProfile = () => { if (snapshotId) trackLoveImpression(snapshotId, match.id, 'profile_open', match.rank); openProfile(); };
  const firstName = match.name?.split(' ')[0] ?? match.name;
  const place = formatLoveDistance(match.distanceKm) ?? (match.country || 'International');
  return (
    <>
      <motion.article ref={impressionRef} data-testid="love-match-card" layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-[10px] border border-app-border bg-app-card p-3 shadow-sm">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onProfile} aria-label={`Voir le profil de ${match.name}`} className="shrink-0 cursor-pointer">
            <ProfileAvatar src={match.avatar || undefined} alt={match.name} size="md" glow="none" shape="cloud" countryCode={flagCode(match.country) ?? undefined} countryFlag={match.flag} />
          </button>
          <button type="button" onClick={onProfile} className="min-w-0 flex-1 cursor-pointer text-left">
            <span className="block truncate text-sm font-bold text-app-text">{match.name}, {match.age}</span>
            <span className="block whitespace-nowrap text-xs text-app-gray">{match.matchScore} % d'affinité{match.online ? ' · En ligne' : ''}</span>
            <span className="mt-0.5 block truncate text-[11px] font-semibold text-app-gray">{place}{match.languages && match.languages.length > 0 ? ` · ${match.languages.join(', ')}` : ''}</span>
          </button>
          <div className="flex shrink-0 items-center gap-2">
            <button type="button" onClick={() => setShowPopup(true)} aria-label={`Pourquoi je propose ${firstName}`} title="Pourquoi cette personne" className="flex h-9 w-9 items-center justify-center rounded-full bg-app-muted text-app-text hover:bg-app-border"><Info className="h-4 w-4" /></button>
            <button type="button" onClick={onPass} aria-label={`Passer ${firstName}`} title="Passer" className="flex h-9 w-9 items-center justify-center rounded-full bg-red-100 text-red-600 hover:bg-red-200"><X className="h-4 w-4" /></button>
            <button type="button" onClick={onLike} disabled={liked} aria-pressed={liked} aria-label={liked ? `Demande de match envoyée à ${firstName}` : `Envoyer une demande de match à ${firstName}`} title={liked ? 'Demande de match envoyée' : 'Demande de match'} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0095F6] text-white hover:bg-[#0077cc] disabled:opacity-50"><Check className="h-4 w-4" /></button>
          </div>
        </div>
      </motion.article>
      <AnimatePresence>{showPopup && <LoveInfoPopup match={match} onClose={() => setShowPopup(false)} />}</AnimatePresence>
    </>
  );
};
