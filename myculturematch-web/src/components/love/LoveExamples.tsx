import React from 'react';
import { LoveMessageBubble } from './LoveMessageBubble';
import { MatchCard } from './MatchCard';
import { WeeklyTrioHeader } from './WeeklyTrioHeader';
import type { ChatMessage } from '@/src/hooks/useLoveChat';
import type { LoveSearchResult } from '@/src/types/love';

const EXAMPLE_PROMPT = 'Une femme de 25 à 35 ans, sérieuse, qui aime voyager';
const userMessage: ChatMessage = { id: 'example-user', role: 'user', content: EXAMPLE_PROMPT };
const assistantMessage: ChatMessage = {
  id: 'example-assistant', role: 'assistant',
  content: 'C’est noté : une femme de 25 à 35 ans, en relation sérieuse, qui aime voyager. Je te propose trois personnes cette semaine ?',
  criteria: ['25 - 35 ans', 'Relation sérieuse', 'voyager'],
  proposal: { snapshotId: 'example' },
};
const sample = (id: string, name: string, age: number, score: number, about: string): LoveSearchResult => ({
  id, name, age, gender: 'female', country: 'Sénégal', flag: 'SN', avatar: '', matchScore: score, online: false,
  interest: '', about, rank: Number(id.slice(-1)), reasons: ['Valeurs proches', 'Langue commune'],
  breakdown: { values: 82, goals: 70, language: 100, culture: 74, interests: 68 },
});
const SAMPLE_TRIO: LoveSearchResult[] = [
  sample('sample1', 'Awa', 28, 92, 'Profils d’exemple : tes vraies cartes auront la photo et la bio de la personne.'),
  sample('sample2', 'Kwame', 31, 88, 'Glisse vers la droite pour aimer, vers la gauche pour passer.'),
  sample('sample3', 'Mariam', 26, 85, 'Les boutons sous la carte font la même chose que le geste.'),
];
const noop = () => undefined;

interface LoveExamplesProps {
  busy: boolean;
  quotaExhausted: boolean;
  onSendText: (text: string) => void;
}

/** Aperçu avec les vrais composants (bulles, bouton, cartes) avant le premier envoi ; le bouton envoie vraiment la phrase d’exemple. */
export const LoveExamples: React.FC<LoveExamplesProps> = ({ busy, quotaExhausted, onSendText }) => (
  <div data-testid="love-examples" className="space-y-4 pl-2 pt-1">
    <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-app-gray">Exemple - voici comment ça s’affiche pour de vrai</p>
    <LoveMessageBubble message={userMessage} showProposal={false} busy={busy} quotaExhausted={quotaExhausted} onRetry={noop} onRunSearch={noop} />
    <LoveMessageBubble message={assistantMessage} showProposal busy={busy} quotaExhausted={quotaExhausted} onRetry={noop} onRunSearch={() => onSendText(EXAMPLE_PROMPT)} />
    <div>
      <WeeklyTrioHeader />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {SAMPLE_TRIO.map((match) => <MatchCard key={match.id} match={match} liked={false} onLike={noop} onPass={noop} onProfile={noop} />)}
      </div>
      <p className="mt-2 text-xs leading-5 text-app-gray">Profils d’exemple avec les vraies cartes : après ta recherche, ce sont tes vraies personnes qui apparaissent ici.</p>
    </div>
  </div>
);
