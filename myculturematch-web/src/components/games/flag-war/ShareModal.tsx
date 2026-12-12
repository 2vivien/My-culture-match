import { Copy, Download } from 'lucide-react';
import type { ShareCardData } from '@/src/services/flagWar';
import { ModalShell } from './ModalShell';
import { ShareCardPreview } from './ShareCardPreview';
import { downloadSharePng, shareText } from './shareExport';

export function ShareModal({ data, onClose, notify }: {
  data: ShareCardData; onClose: () => void; notify: (message: string) => void;
}) {
  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText(data));
      notify('Texte de partage copié dans le presse-papiers.');
    } catch {
      notify('Copie impossible dans ce navigateur — sélectionne le texte de la carte.');
    }
  };

  return (
    <ModalShell title="Carte de partage" onClose={onClose}>
      <div className="flex flex-col items-center gap-4 p-4">
        <ShareCardPreview data={data} />
        <div className="grid w-full grid-cols-2 gap-2.5">
          <button type="button" onClick={() => void copyText()}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#263750] bg-[#16233A] px-3 py-2.5 text-xs font-bold text-[#EEF3FA]">
            <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copier le texte
          </button>
          <button type="button" onClick={() => { downloadSharePng(data, 'story'); notify('Visuel 1080×1350 téléchargé.'); }}
            className="flex items-center justify-center gap-1.5 rounded-lg bg-[#E8A33D] px-3 py-2.5 text-xs font-black text-[#111C2E]">
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> PNG 1080×1350
          </button>
        </div>
        <button type="button" onClick={() => { downloadSharePng(data, 'link'); notify('Visuel 1200×630 téléchargé.'); }}
          className="flex items-center justify-center gap-1.5 rounded-lg border border-[#263750] bg-[#16233A] px-3 py-2 text-xs font-bold text-[#EEF3FA]">
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> PNG aperçu de lien 1200×630
        </button>
      </div>
    </ModalShell>
  );
}
