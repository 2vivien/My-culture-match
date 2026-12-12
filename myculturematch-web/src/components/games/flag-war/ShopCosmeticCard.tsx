import type { CosmeticId, Inventory, ShopProduct } from '@/src/services/flagWar';
import { CosmeticRow } from './CosmeticRow';

interface CosProps {
  products: ShopProduct[]; inventory: Inventory;
  onBuy: (productId: string) => Promise<void>;
  onToggle: (id: CosmeticId, equipped: boolean) => void;
  onPreview: (id: CosmeticId) => void;
}

export function ShopCosmeticCard(p: CosProps) {
  return (
    <section className="flex flex-col rounded-lg border border-[#2A5A7A] bg-[#16233A] p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-black text-[#7DD3FC]">Effets visuels</h3>
        <span className="rounded-md bg-[#132A44] px-2 py-0.5 text-[9px] font-black uppercase text-[#7DD3FC]">100 % cosmétique · 0 pt</span>
      </div>
      <p className="mt-0.5 text-[11px] text-[#9AA9BE]">Personnalise l’aura de ton pays, sans aucun avantage de score.</p>
      <div className="mt-3 space-y-2.5">
        {p.products.map((prod) => (
          <CosmeticRow key={prod.id} product={prod} inventory={p.inventory}
            onBuy={p.onBuy} onToggle={p.onToggle} onPreview={p.onPreview} />
        ))}
      </div>
      <p className="mt-3 rounded-lg border border-[#263750] bg-[#0B1220] p-2.5 text-center text-[11px] text-[#9AA9BE]">
        Clique sur <strong className="text-[#EEF3FA]">Aperçu</strong> pour tester l’effet sur ton pays.
      </p>
    </section>
  );
}
