import React from 'react';
import { RotateCcw } from 'lucide-react';
import { MatchCard } from './MatchCard';
import { WeeklyTrioHeader } from './WeeklyTrioHeader';
import type { LoveSearchResult } from '@/src/types/love';

interface LoveResultsProps {
  results: LoveSearchResult[];
  snapshotId?: string;
  liked: Record<string, boolean>;
  passed: Record<string, boolean>;
  busy: boolean;
  quotaExhausted: boolean;
  showMore: boolean;
  onLike: (snapshotId: string | undefined, id: string) => void;
  onPass: (snapshotId: string | undefined, id: string) => void;
  onProfile: (id: string) => void;
  onMore: () => void;
}

export const LoveResults: React.FC<LoveResultsProps> = ({ results, snapshotId, liked, passed, busy, quotaExhausted, showMore, onLike, onPass, onProfile, onMore }) => {
  if (results.length === 0) return <p className="pl-2 pt-1 text-xs text-app-gray" data-testid="love-empty-results">Aucun profil à afficher pour cette recherche.</p>;
  const cards = results.filter((r) => !passed[r.id]);
  if (!cards.length) return null;
  const showTrio = cards.length >= 3;
  const trio = showTrio ? cards.slice(0, 3) : [];
  const rest = showTrio ? cards.slice(3) : cards;
  const renderCard = (match: LoveSearchResult) => (
    <MatchCard key={match.id} match={match} snapshotId={snapshotId} liked={Boolean(liked[match.id])} onLike={() => onLike(snapshotId, match.id)} onPass={() => onPass(snapshotId, match.id)} onProfile={() => onProfile(match.id)} />
  );
  return (
    <div className="pl-2 pt-1">
      {showTrio && <WeeklyTrioHeader />}
      {showTrio && <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">{trio.map(renderCard)}</div>}
      {rest.length > 0 && <div className={`grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 ${showTrio ? 'mt-5' : ''}`}>{rest.map(renderCard)}</div>}
      {showMore && (
        <button onClick={onMore} disabled={busy || quotaExhausted} className="mt-4 flex items-center gap-1.5 rounded-full border border-app-border px-3 py-2 text-xs font-semibold text-app-gray hover:text-app-text disabled:opacity-40">
          <RotateCcw className="h-3.5 w-3.5" />Autres profils
        </button>
      )}
    </div>
  );
};
