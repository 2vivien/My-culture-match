import { GRAND_HOURLY_LIMIT } from '@/src/services/flagWar';
import { formatNumber } from '@/src/services/flagWar';
import type { CosmeticId, Inventory, ShopProduct } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';
import { ModalShell } from './ModalShell';
import { ShopCosmeticCard } from './ShopCosmeticCard';
import { ShopPackCard } from './ShopPackCard';

interface ShopProps {
  catalog: ShopProduct[]; inventory: Inventory; playerName: string; playerIso: string; playerRank: number;
  onClose: () => void; onBuy: (productId: string) => Promise<void>;
  onToggleCosmetic: (id: CosmeticId, equipped: boolean) => void; onPreviewCosmetic: (id: CosmeticId) => void;
}

export function ShopModal(p: ShopProps) {
  const flash = p.catalog.filter((x) => x.category === 'flash');
  const grand = p.catalog.filter((x) => x.category === 'grand');
  const cosmetics = p.catalog.filter((x) => x.category === 'cosmetic');

  return (
    <ModalShell title="Boutique" onClose={p.onClose} wide>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
        <span className="flex items-center gap-1.5 rounded-lg border border-[#8A6414] bg-[#16233A] px-2.5 py-1 text-xs font-bold text-[#F2C14E]">
          <CountryFlag iso={p.playerIso} className="text-xs" /> {p.playerName} · n°{p.playerRank}
        </span>
        <span className="text-xs text-[#9AA9BE]">Paiements simulés : le crédit n’intervient qu’après confirmation (webhook mock).</span>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto flagwar-scroll p-4 lg:grid-cols-3">
        <ShopPackCard title="Drapeaux Flash" subtitle="Expire après 15 min sans activité sur le pays"
          products={flash} accentText="text-[#F5A35C]" accentBorder="border-[#8A4A14]"
          buyLabel="Acheter les Drapeaux Flash" onBuy={p.onBuy} />
        <ShopPackCard title="Grands Drapeaux" subtitle="+10 points permanents · plafond 3/heure"
          products={grand} accentText="text-[#F2C14E]" accentBorder="border-[#8A6414]"
          buyLabel="Acheter Grand Drapeau"
          disabledHint={`Plafond horaire atteint (${GRAND_HOURLY_LIMIT}/${GRAND_HOURLY_LIMIT})`}
          disabledFor={(prod) => p.inventory.grandPurchasedThisHour + prod.quantity > GRAND_HOURLY_LIMIT}
          onBuy={p.onBuy} />
        <ShopCosmeticCard products={cosmetics} inventory={p.inventory}
          onBuy={p.onBuy} onToggle={p.onToggleCosmetic} onPreview={p.onPreviewCosmetic} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#263750] px-4 py-3 text-xs text-[#9AA9BE]">
        <span>Mobile Money & carte (simulation) · <strong className="text-[#F2C14E]">max {GRAND_HOURLY_LIMIT} Grands/heure</strong></span>
        <span>Quota : <strong className="tabular-nums text-[#EEF3FA]">{p.inventory.grandPurchasedThisHour}/{GRAND_HOURLY_LIMIT} cette heure</strong></span>
        <span>Portefeuille mock : <strong className="tabular-nums text-[#7FD6AE]">{formatNumber(p.inventory.walletFcfa)} FCFA</strong></span>
      </div>
    </ModalShell>
  );
}
