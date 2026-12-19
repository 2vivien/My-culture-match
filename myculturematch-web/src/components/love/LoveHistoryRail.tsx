import React from 'react';
import { PanelRightClose, Plus, Trash2 } from 'lucide-react';

export interface LoveHistoryItem {
  id: string;
  title: string;
  createdAt: string | Date;
}

interface LoveHistoryRailProps {
  conversations: LoveHistoryItem[];
  onClose: () => void;
  onNew: () => void;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export const LoveHistoryRail: React.FC<LoveHistoryRailProps> = ({ conversations, onClose, onNew, onSelect, onRemove }) => (
  <aside className="hidden w-72 shrink-0 flex-col border-l border-app-border bg-app-muted/40 p-4 xl:flex">
    <div className="flex items-center gap-2">
      <button type="button" onClick={onClose} aria-label="Masquer l’historique" title="Masquer l’historique" className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 hover:bg-app-card"><PanelRightClose className="h-4 w-4" /></button>
      <p className="text-xs font-bold uppercase tracking-wider text-app-gray">Historique</p>
      <button type="button" onClick={onNew} aria-label="Nouvelle discussion" title="Nouvelle discussion" className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg border border-app-border text-zinc-700 hover:bg-app-card"><Plus className="h-4 w-4" /></button>
    </div>
    <div className="hide-scrollbar mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
      {conversations.length === 0 ? (
        <p className="text-[11px] text-app-gray">Aucune conversation pour l’instant. Lancez-en une avec +.</p>
      ) : conversations.map((item) => (
        <div key={item.id} className="flex items-center gap-1 rounded-lg border border-app-border bg-app-card px-2 py-2">
          <button type="button" onClick={() => onSelect(item.id)} className="min-w-0 flex-1 text-left hover:text-app-text">
            <span className="line-clamp-2 block text-xs font-semibold text-app-text">{item.title}</span>
            <span className="mt-0.5 block text-[10px] text-app-gray">{new Date(item.createdAt).toLocaleDateString()}</span>
          </button>
          <button type="button" onClick={() => onRemove(item.id)} aria-label={`Effacer la conversation « ${item.title} »`} title="Effacer cette conversation" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ))}
    </div>
  </aside>
);
