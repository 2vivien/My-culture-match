import { WifiOff } from 'lucide-react';

export function NetworkBanner({ down, onReconnect }: { down: boolean; onReconnect: () => void }) {
  if (!down) return null;
  return (
    <div className="flex items-center justify-center gap-3 bg-[#8C2B23] px-3 py-1.5 text-white" role="alert">
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <p className="text-xs font-semibold">Connexion perdue — les scores affichés peuvent être obsolètes. Reconnexion…</p>
      <button type="button" onClick={onReconnect} className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#8C2B23]">
        Reconnexion
      </button>
    </div>
  );
}
