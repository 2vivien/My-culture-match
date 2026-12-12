import { useState } from 'react';
import { formatNumber } from '@/src/services/flagWar';
import type { ShopProduct } from '@/src/services/flagWar';

interface PackProps {
  title: string; subtitle: string; products: ShopProduct[]; accentText: string; accentBorder: string;
  buyLabel: string; disabledFor?: (product: ShopProduct) => boolean; disabledHint?: string;
  onBuy: (productId: string) => Promise<void>;
}

export function ShopPackCard(p: PackProps) {
  const [selectedId, setSelectedId] = useState(p.products[0]?.id ?? '');
  const [pending, setPending] = useState(false);
  const selected = p.products.find((x) => x.id === selectedId);
  const blocked = selected ? (p.disabledFor?.(selected) ?? false) : true;

  const handleBuy = async () => {
    if (!selected || blocked) return;
    setPending(true);
    await p.onBuy(selected.id);
    setPending(false);
  };

  return (
    <section className={`flex flex-col justify-between rounded-lg border bg-[#16233A] p-4 ${p.accentBorder}`}>
      <div>
        <h3 className={`text-sm font-black ${p.accentText}`}>{p.title}</h3>
        <p className="mt-0.5 text-[11px] text-[#9AA9BE]">{p.subtitle}</p>
        <div className="mt-3 space-y-2">
          {p.products.map((prod) => (
            <label key={prod.id} className="flex cursor-pointer items-center justify-between rounded-lg border border-[#263750] bg-[#0B1220] px-2.5 py-2">
              <span className="flex items-center gap-2">
                <input type="radio" name={p.title} checked={selectedId === prod.id}
                  onChange={() => setSelectedId(prod.id)} className="accent-[#E8A33D]" />
                <span className="text-xs font-bold text-[#EEF3FA]">{prod.label}</span>
              </span>
              <span className={`text-xs font-black tabular-nums ${p.accentText}`}>{formatNumber(prod.priceFcfa)} FCFA</span>
            </label>
          ))}
        </div>
        {selected && <p className="mt-2 text-[11px] leading-relaxed text-[#9AA9BE]">{selected.description}</p>}
      </div>
      <button type="button" onClick={handleBuy} disabled={blocked || pending}
        className="mt-4 w-full rounded-lg bg-[#E8A33D] py-2.5 text-xs font-black text-[#111C2E] disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm">
        {pending ? 'Paiement en attente…' : blocked && p.disabledHint ? p.disabledHint : p.buyLabel}
      </button>
    </section>
  );
}
