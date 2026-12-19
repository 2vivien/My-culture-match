import React from 'react';
import { ChevronRight, Loader2, Mic, MicOff, Send, Square } from 'lucide-react';
import type { AgentAudioMeta } from '@/src/hooks/useAgentConversation';
import type { useVoiceInput } from '@/src/hooks/useVoiceInput';

const QUICK_PROMPTS = [
  'Une femme de 25 à 35 ans, sérieuse, qui aime voyager',
  'Un homme de 30 ans qui aime la musique',
  'Une personne proche de chez moi',
  'Je cherche une relation sérieuse, 25 à 40 ans',
];

interface LoveComposerProps {
  query: string;
  dictation: AgentAudioMeta | null;
  voice: ReturnType<typeof useVoiceInput>;
  busy: boolean;
  quotaExhausted: boolean;
  onQueryChange: (text: string) => void;
  onSend: () => void;
  onSendText: (text: string) => void;
}

export const LoveComposer: React.FC<LoveComposerProps> = ({ query, dictation, voice, busy, quotaExhausted, onQueryChange, onSend, onSendText }) => (
  <div className="shrink-0 border-t border-app-border bg-app-card/95 px-4 pb-4 pt-3 backdrop-blur sm:px-7">
    <div className="mx-auto max-w-3xl">
      <div className="mb-2 flex max-w-3xl flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button key={prompt} onClick={() => onSendText(prompt)} disabled={busy || quotaExhausted} className="flex items-center gap-1.5 rounded-full border border-app-border bg-app-bg px-3 py-1.5 text-xs text-app-gray hover:border-zinc-400 hover:text-app-text disabled:opacity-40">
            <span className="line-clamp-1">{prompt}</span><ChevronRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        ))}
      </div>
      <div className="rounded-[24px] border border-app-border bg-zinc-100 p-2 shadow-sm dark:bg-zinc-800">
        <div className="flex items-end gap-2">
          <textarea value={query} onChange={(e) => onQueryChange(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); } }} rows={2} placeholder="Dis-moi ce que tu recherches…" className="min-h-[56px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-app-text outline-none placeholder:text-app-gray" />
          {voice.state !== 'unsupported' && (
            <button type="button" data-testid="love-mic" onClick={() => (voice.state === 'recording' ? voice.stop() : void voice.start())} disabled={busy || voice.state === 'transcribing'} aria-label={voice.state === 'recording' ? 'Arrêter la dictée' : 'Dicter un message'} title={voice.state === 'denied' ? 'Micro refusé par le navigateur' : voice.state === 'recording' ? 'Arrêter (60 s au plus)' : 'Dicter (relu avant envoi)'} className={`mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-app-border ${voice.state === 'recording' ? 'bg-red-500 text-white' : 'text-app-text hover:bg-app-card'} disabled:opacity-40`}>
              {voice.state === 'recording' ? <Square className="h-4 w-4" /> : voice.state === 'transcribing' ? <Loader2 className="h-5 w-5 animate-spin" /> : voice.state === 'denied' ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
          <button onClick={onSend} disabled={!query.trim() || busy || quotaExhausted} aria-label="Envoyer" title="Envoyer" className="mb-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-white disabled:opacity-40 dark:bg-zinc-100 dark:text-zinc-900"><Send className="h-5 w-5" /></button>
        </div>
      </div>
      {(voice.state === 'denied' || voice.error) && <p role="status" className="mt-2 text-center text-[11px] text-red-600">{voice.state === 'denied' ? 'Micro refusé : autorise-le dans ton navigateur, ou écris ton message.' : voice.error}</p>}
      {dictation && <p className="mt-2 text-center text-[11px] text-app-gray">Texte dicté : relis-le et corrige-le si besoin avant d’envoyer.</p>}
      <p className="mt-2 text-center text-[11px] text-app-gray">Entrée pour envoyer · Maj+Entrée pour aller à la ligne · consentement et blocages toujours respectés</p>
    </div>
  </div>
);
