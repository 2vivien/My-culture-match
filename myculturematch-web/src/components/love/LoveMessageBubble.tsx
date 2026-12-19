import React from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Search } from 'lucide-react';
import type { ChatMessage } from '@/src/hooks/useLoveChat';

interface LoveMessageBubbleProps {
  message: ChatMessage;
  showProposal: boolean;
  busy: boolean;
  quotaExhausted: boolean;
  onRetry: (clientMessageId: string) => void;
  onRunSearch: () => void;
}

export const LoveMessageBubble: React.FC<LoveMessageBubbleProps> = ({ message, showProposal, busy, quotaExhausted, onRetry, onRunSearch }) => (
  <>
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[88%] rounded-[24px] px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'rounded-br-md bg-[#e77259] text-white' : 'rounded-bl-md bg-app-muted text-app-text'}`}>
        <p>{message.content}</p>
        {message.status === 'failed' && message.clientMessageId && (
          <button type="button" data-testid="love-retry-send" onClick={() => onRetry(message.clientMessageId!)} disabled={busy} className="mt-2 flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold hover:bg-white/30 disabled:opacity-50">
            <RotateCcw className="h-3 w-3" />Non envoyé · Réessayer
          </button>
        )}
        {message.criteria && message.criteria.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {message.criteria.map((c) => <span key={c} className="rounded-full border border-current/10 bg-white/60 px-2.5 py-1 text-[11px] font-semibold text-app-text dark:bg-black/10">{c}</span>)}
          </div>
        )}
      </div>
    </motion.div>
    {showProposal && message.proposal && (
      <div className="pl-2 pt-1">
        <button type="button" data-testid="love-run-search" onClick={onRunSearch} disabled={busy || quotaExhausted} className="flex items-center gap-1.5 rounded-full bg-[#e77259] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40">
          <Search className="h-3.5 w-3.5" />Lancer la recherche
        </button>
      </div>
    )}
  </>
);

export const LoveTypingBubble: React.FC = () => (
  <div className="flex justify-start">
    <div className="rounded-[24px] rounded-bl-md bg-app-muted px-4 py-3">
      <span className="inline-flex gap-1"><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray [animation-delay:120ms]" /><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-app-gray [animation-delay:240ms]" /></span>
    </div>
  </div>
);
