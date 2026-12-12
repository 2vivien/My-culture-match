import { Crown, Eye, Star, Waves } from 'lucide-react';
import { formatNumber } from '@/src/services/flagWar';
import type { CosmeticId, Inventory, ShopProduct } from '@/src/services/flagWar';

const ICONS: Record<CosmeticId, typeof Crown> = { golden_mast: Crown, shockwave: Waves, sparks: Star };

interface RowProps {
  key?: string;
  product: ShopProduct; inventory: Inventory;
  onBuy: (productId: string) => Promise<void>;
  onToggle: (id: CosmeticId, equipped: boolean) => void;
  onPreview: (id: CosmeticId) => void;
}

export function CosmeticRow(p: RowProps) {
  const id = p.product.cosmeticId as CosmeticId;
  const Icon = ICONS[id];
  const owned = p.inventory.ownedCosmetics.includes(id);
  const equipped = p.inventory.equippedCosmetics[id];
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-[#263750] bg-[#0B1220] p-2.5">
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#16233A] text-[#F2C14E]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-bold text-[#EEF3FA]">{p.product.label}</span>
          <span className="block truncate text-[10px] text-[#9AA9BE]">{p.product.description}</span>
          <span className="block text-[11px] font-black tabular-nums text-[#7DD3FC]">{formatNumber(p.product.priceFcfa)} FCFA</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col gap-1">
        <button type="button" onClick={() => p.onPreview(id)}
          className="flex items-center gap-1 rounded-md bg-[#16233A] px-2 py-1 text-[10px] font-bold text-[#9AA9BE]">
          <Eye className="h-3 w-3" aria-hidden="true" /> Aperçu
        </button>
        {owned ? (
          <button type="button" onClick={() => p.onToggle(id, !equipped)}
            className={`rounded-md px-2.5 py-1 text-[10px] font-extrabold ${equipped ? 'bg-[#10261C] text-[#7FD6AE]' : 'bg-[#132A44] text-[#7DD3FC]'}`}>
            {equipped ? 'Équipé' : 'Équiper'}
          </button>
        ) : (
          <button type="button" onClick={() => void p.onBuy(p.product.id)}
            className="rounded-md bg-[#16233A] px-2.5 py-1 text-[10px] font-extrabold text-[#EEF3FA]">Acheter</button>
        )}
      </span>
    </div>
  );
}
