import { Crosshair, Minus, Plus } from 'lucide-react';

export function MapControls({ onZoom, onCenterPlayer }: {
  onZoom: (factor: number) => void; onCenterPlayer: () => void;
}) {
  const btn = 'flex items-center justify-center text-[#EEF3FA]';
  return (
    <div className="absolute bottom-12 left-3 z-20 flex flex-col gap-1.5 lg:bottom-4">
      <div className="flex flex-col overflow-hidden rounded-lg border border-[#263750] bg-[#111C2E]">
        <button type="button" aria-label="Zoomer" onClick={() => onZoom(1.45)} className={`${btn} h-8 w-9 border-b border-[#263750]`}>
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Dézoomer" onClick={() => onZoom(0.7)} className={`${btn} h-8 w-9`}>
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <button type="button" onClick={onCenterPlayer}
        className="flex items-center gap-1.5 rounded-lg border border-[#8A6414] bg-[#111C2E] px-2.5 py-2 text-[11px] font-bold text-[#F2C14E]">
        <Crosshair className="h-3.5 w-3.5" aria-hidden="true" /> <span className="hidden sm:inline">Mon pays</span>
      </button>
    </div>
  );
}
