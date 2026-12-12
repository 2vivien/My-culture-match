import { Crown, Flag, Zap } from 'lucide-react';
import type { FlagKind } from '@/src/services/flagWar';

interface ActionsProps {
  stockAvailable: number; flashPacks: number; grandFlags: number;
  placing: FlagKind | null; onPlace: (kind: FlagKind) => void; onOpenShop: () => void;
}

interface ActionDef {
  kind: FlagKind; label: string; sub: string; count: string; icon: typeof Flag;
  classes: string; badge: string; emptyHint: string;
}

export function ActionButtons(p: ActionsProps) {
  const defs: ActionDef[] = [
    { kind: 'standard', label: '+1 Drapeau', sub: p.stockAvailable <= 0 ? 'Stock vide' : 'Permanent · 1 stock',
      count: `${p.stockAvailable}`, icon: Flag, classes: 'border-[#2A5A7A] bg-[#132A44] text-[#7DD3FC]', badge: 'bg-[#38BDF8] text-[#0B1220]', emptyHint: 'Stock vide' },
    { kind: 'flash', label: '+3 Flash', sub: p.flashPacks <= 0 ? 'Boutique →' : 'Tempo · 15 min',
      count: `${p.flashPacks}`, icon: Zap, classes: 'border-[#8A4A14] bg-[#2E1A0C] text-[#F5A35C]', badge: 'bg-[#F97316] text-[#0B1220]', emptyHint: 'Boutique →' },
    { kind: 'grand', label: '+10 Grand', sub: p.grandFlags <= 0 ? 'Boutique →' : 'Permanent · onde large',
      count: `${p.grandFlags}`, icon: Crown, classes: 'border-[#8A6414] bg-[#2E2308] text-[#F2C14E]', badge: 'bg-[#E8A33D] text-[#0B1220]', emptyHint: 'Boutique →' },
  ];
  const isEmpty = (kind: FlagKind) => (kind === 'standard' ? p.stockAvailable <= 0 : kind === 'flash' ? p.flashPacks <= 0 : p.grandFlags <= 0);

  return (
    <div className="grid grid-cols-3 gap-2">
      {defs.map((d) => {
        const Icon = d.icon;
        const empty = isEmpty(d.kind);
        return (
          <button key={d.kind} type="button" disabled={p.placing !== null}
            onClick={() => (empty && d.kind !== 'standard' ? p.onOpenShop() : p.onPlace(d.kind))}
            className={`relative flex min-h-[52px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 disabled:opacity-50 ${d.classes}`}
            title={empty ? d.emptyHint : undefined}>
            <span className={`absolute -top-1.5 right-1.5 rounded-md px-1.5 text-[10px] font-black tabular-nums ${d.badge}`}>{d.count}</span>
            <span className="flex items-center gap-1.5 text-xs font-black tabular-nums sm:text-sm">
              <Icon className="h-4 w-4" aria-hidden="true" /> {p.placing === d.kind ? '…' : d.label}
            </span>
            <span className="text-[10px] font-semibold">{d.sub}</span>
          </button>
        );
      })}
    </div>
  );
}
