import React from 'react';
import { animate, motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { Check, Heart, MapPin, MessageCircle, X } from 'lucide-react';
import { useCardImpression } from '@/src/hooks/useCardImpression';
import { trackLoveImpression } from '@/src/lib/loveImpressions';
import type { LoveSearchResult } from '@/src/types/love';

interface MatchCardProps {
  match: LoveSearchResult;
  snapshotId?: string;
  liked: boolean;
  onLike: () => void;
  onPass: () => void;
  onProfile: () => void;
}

export const MatchCard: React.FC<MatchCardProps> = ({ match, snapshotId, liked, onLike, onPass, onProfile: openProfile }) => {
  // #350-b : impression au montage/vu à 50 %/ouverture ; geste : droite = j'aime, gauche = passer (boutons conservés).
  const impressionRef = useCardImpression<HTMLElement>(snapshotId, match.id, match.rank);
  const onProfile = () => { if (snapshotId) trackLoveImpression(snapshotId, match.id, 'profile_open', match.rank); openProfile(); };
  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-240, 240], [-7, 7]);
  const likeOpacity = useTransform(dragX, [30, 120], [0, 1]); const passOpacity = useTransform(dragX, [-30, -120], [0, 1]);
  const handleDragEnd = (_event: unknown, info: PanInfo) => {
    if ((info.offset.x > 110 || info.velocity.x > 550) && !liked) onLike();
    else if (info.offset.x < -110 || info.velocity.x < -550) onPass();
    void animate(dragX, 0, { type: 'spring', stiffness: 260, damping: 24 });
  };
  return (
    <motion.article ref={impressionRef} data-testid="love-match-card" layout initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} drag="x" dragMomentum={false} style={{ x: dragX, rotate: dragRotate }} onDragEnd={handleDragEnd} whileDrag={{ scale: 1.015, zIndex: 30 }} className="relative overflow-hidden rounded-[28px] border border-app-border bg-app-card shadow-sm">
      <motion.span aria-hidden="true" style={{ opacity: likeOpacity }} className="pointer-events-none absolute right-4 top-24 z-20 -rotate-12 rounded-[8px] border-2 border-emerald-500 bg-white/90 px-3 py-1 text-sm font-black uppercase tracking-wide text-emerald-600">J’aime</motion.span>
      <motion.span aria-hidden="true" style={{ opacity: passOpacity }} className="pointer-events-none absolute left-4 top-24 z-20 rotate-12 rounded-[8px] border-2 border-red-500 bg-white/90 px-3 py-1 text-sm font-black uppercase tracking-wide text-red-600">Passer</motion.span>
      <div role="button" tabIndex={0} aria-label={`Voir le profil de ${match.name}`} onClick={onProfile} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onProfile(); }} className="relative aspect-[4/4.8] cursor-pointer overflow-hidden bg-app-muted">
        {match.avatar ? <img src={match.avatar} alt={match.name} className="h-full w-full object-cover transition duration-500 hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center text-5xl font-semibold text-app-gray">{match.name?.charAt(0)}</div>}
        <div className="absolute inset-x-3 top-3 flex justify-between gap-2"><span className="rounded-full bg-black/70 px-3 py-1.5 text-sm font-bold text-white backdrop-blur">{match.matchScore}%</span>{match.online && <span className="rounded-full bg-white/90 px-2.5 py-1.5 text-xs font-semibold text-gray-800"><span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />En ligne</span>}</div>
        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white drop-shadow-lg"><div className="min-w-0"><h3 className="truncate text-xl font-semibold">{match.name}, {match.age}</h3><p className="flex items-center gap-1 text-sm opacity-90"><MapPin className="h-3.5 w-3.5" />{match.country || 'International'}</p></div><span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold backdrop-blur">Top {match.rank}</span></div>
      </div>
      <div className="space-y-4 p-4">
        <p className="line-clamp-2 text-sm leading-6 text-app-gray">{match.about || 'Profil culturellement ouvert et disponible pour faire connaissance.'}</p>
        <div className="space-y-2">{match.reasons.slice(0, 3).map((reason) => <div key={reason} className="flex items-start gap-2 text-xs text-app-text"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{reason}</div>)}</div>
        <div className="grid grid-cols-3 gap-1.5">{[['Valeurs', match.breakdown.values], ['Culture', match.breakdown.culture], ['Intérêts', match.breakdown.interests]].map(([label, value]) => <div key={label as string} className="rounded-xl bg-app-muted p-2 text-center"><p className="text-sm font-semibold">{value}%</p><p className="text-[10px] text-app-gray">{label}</p></div>)}</div>
        <div className="flex items-center gap-2">
          <button onClick={onPass} aria-label="Passer" className="flex h-10 w-10 items-center justify-center rounded-full border border-app-border text-app-gray hover:bg-app-muted"><X className="h-4 w-4" /></button>
          <button onClick={onLike} disabled={liked} className="flex h-10 flex-1 items-center justify-center gap-2 rounded-full bg-[#e77259] text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"><Heart className="h-4 w-4 fill-current" />{liked ? 'Requête envoyée' : 'Envoyer une requête'}</button>
          <button onClick={onProfile} aria-label="Voir le profil" className="flex h-10 w-10 items-center justify-center rounded-full border border-app-border text-app-text hover:bg-app-muted"><MessageCircle className="h-4 w-4" /></button>
        </div>
      </div>
    </motion.article>
  );
};
