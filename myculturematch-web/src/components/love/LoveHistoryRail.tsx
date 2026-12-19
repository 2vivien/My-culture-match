import React, { useEffect, useState } from 'react';
import { PanelRightClose, Trash2 } from 'lucide-react';

export interface LoveHistoryItem {
  id: string;
  title: string;
  createdAt: string | Date;
}

interface LoveHistoryRailProps {
  conversations: LoveHistoryItem[];
  activeId?: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

export const LoveHistoryRail: React.FC<LoveHistoryRailProps> = ({ conversations, activeId, onClose, onSelect, onRemove }) => {
  const [selectedId, setSelectedId] = useState<string | null>(activeId ?? null);
  useEffect(() => { setSelectedId(activeId ?? null); }, [activeId]);
  const currentId = activeId ?? selectedId;
  return (
  <aside className="hidden w-72 shrink-0 flex-col border-l border-app-border bg-app-muted/40 p-4 xl:flex">
    <div className="flex items-center gap-2">
      <button type="button" onClick={onClose} aria-label="Masquer l’historique" title="Masquer l’historique" className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-700 hover:bg-app-card"><PanelRightClose className="h-4 w-4" /></button>
      <p className="text-xs font-bold uppercase tracking-wider text-app-gray">Historique</p>
    </div>
    <div className="hide-scrollbar mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto">
      {conversations.length === 0 ? (
        <p className="text-[11px] text-app-gray">Aucune conversation pour l’instant. Lancez-en une avec le bouton + en haut.</p>
      ) : conversations.map((item) => (
        <div key={item.id} className={`flex items-center gap-1 rounded-lg border px-2 py-2 ${item.id === currentId ? 'border-zinc-500 bg-zinc-300 font-semibold dark:border-zinc-400 dark:bg-zinc-700' : 'border-app-border bg-app-card'}`}>
          <button type="button" onClick={() => { setSelectedId(item.id); onSelect(item.id); }} aria-current={item.id === currentId ? 'true' : undefined} className="min-w-0 flex-1 text-left hover:text-app-text">
            <span className="line-clamp-2 block text-xs font-semibold text-app-text">{item.title}</span>
            <span className="mt-0.5 block text-[10px] text-app-gray">{new Date(item.createdAt).toLocaleDateString()}</span>
          </button>
          <button type="button" onClick={() => onRemove(item.id)} aria-label={`Effacer la conversation « ${item.title} »`} title="Effacer cette conversation" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ))}
    </div>
  </aside>
  );
};
