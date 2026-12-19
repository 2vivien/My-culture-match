import React, { useState } from 'react';
import { RotateCcw, Send, X } from 'lucide-react';
import { useAgentConversation } from '@/src/hooks/useAgentConversation';
import { agentService, type AgentProposal, type OnboardingTurnResponse } from '@/src/services/agentService';
import { PROPOSAL_LABELS } from '@/src/lib/onboardingProposals';

// Une seule question à la fois : l'assistant pose l'origine d'abord
// (même ordre que les questions backend), puis le reste tour par tour.
const WELCOME = 'Tu peux remplir ton profil en me parlant. Je préremplis, tu vérifies, rien n’est enregistré sans toi. D’où viens-tu ?';

const display = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value));

interface OnboardingAssistantProps {
  proposals: AgentProposal[];
  onProposals: (proposals: AgentProposal[]) => void;
  onReject: (signalId: string) => Promise<void>;
}

/** #349-b — Assistant d'onboarding : propose des valeurs pour le formulaire, ne les enregistre jamais.
 *  Le bloc n'a pas de titre visible : il entre directement dans la conversation.
 *  L'assistant de conversation vit dans l'onboarding Love (LoveColumn), pas ici. */
export const OnboardingAssistant: React.FC<OnboardingAssistantProps> = ({ proposals, onProposals, onReject }) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const conv = useAgentConversation<OnboardingTurnResponse>('onboarding', {
    welcome: WELCOME,
    sendTurn: (input) => agentService.onboardingTurn(input),
    toAssistant: (data) => ({ content: data.reply }),
  });
  const send = async () => {
    const value = text;
    setText('');
    const out = await conv.send(value);
    if (out?.ok) onProposals(out.result.proposals);
  };
  const retry = async (clientMessageId: string) => {
    const out = await conv.retry(clientMessageId);
    if (out?.ok) onProposals(out.result.proposals);
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mx-auto mb-4 flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 shadow-sm hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
        Remplir en discutant
      </button>
    );
  }
  return (
    <section aria-label="Remplir en discutant" className="z-20 mx-auto mb-4 w-full max-w-xl rounded-3xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex items-center justify-end">
        <button type="button" onClick={() => setOpen(false)} aria-label="Fermer l’assistant" className="flex h-7 w-7 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"><X className="h-4 w-4" /></button>
      </div>
      <div className="max-h-56 space-y-2 overflow-y-auto">
        {conv.messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.role === 'user' ? 'bg-primary text-white' : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-100'}`}>
              <p>{m.content}</p>
              {m.status === 'failed' && m.clientMessageId && (
                <button type="button" onClick={() => retry(m.clientMessageId!)} disabled={conv.sending} className="mt-1 flex items-center gap-1 text-[11px] font-semibold underline disabled:opacity-50"><RotateCcw className="h-3 w-3" />Non envoyé · Réessayer</button>
              )}
            </div>
          </div>
        ))}
      </div>
      {proposals.length > 0 && (
        <ul data-testid="onboarding-proposals" className="mt-3 space-y-1.5">
          {proposals.map((p) => (
            <li key={p.signalId} className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-zinc-800 dark:bg-amber-950/30 dark:text-zinc-100">
              <span className="font-semibold">{PROPOSAL_LABELS[p.field]} :</span><span className="min-w-0 flex-1 truncate">{display(p.value)}</span>
              <span className="text-[10px] text-zinc-500">proposé, à vérifier</span>
              <button type="button" onClick={() => { void onReject(p.signalId); }} className="rounded-full border border-zinc-300 px-2 py-0.5 font-semibold hover:bg-white dark:border-zinc-600 dark:hover:bg-zinc-800">Refuser</button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex items-end gap-2">
        <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void send(); } }} rows={2} placeholder="Parle-moi de toi…" className="min-h-[48px] flex-1 resize-none rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none dark:border-zinc-700 dark:bg-zinc-800" />
        <button type="button" onClick={() => { void send(); }} disabled={!text.trim() || conv.sending} aria-label="Envoyer à l’assistant" className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-900 text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"><Send className="h-5 w-5" /></button>
      </div>
    </section>
  );
};
