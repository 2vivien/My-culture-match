import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export function ModalShell({ title, onClose, wide = false, children }: {
  title: string; onClose: () => void; wide?: boolean; children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-3 sm:p-5"
      role="dialog" aria-modal="true" aria-label={title}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-lg border border-[#263750] bg-[#111C2E] ${wide ? 'max-w-3xl' : 'max-w-md'}`}>
        <div className="flex items-center justify-between border-b border-[#263750] px-4 py-3">
          <h2 className="text-base font-black text-[#EEF3FA]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#16233A] text-[#9AA9BE] hover:text-white">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
