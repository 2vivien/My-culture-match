import { Clock } from 'lucide-react';
import type { StockState } from '@/src/services/flagWar';
import { formatMinutesLeft } from './format';

export function StockCard({ stock, now }: { stock: StockState; now: number }) {
  const empty = stock.available <= 0;
  const full = stock.available >= stock.max;
  const left = Math.max(0, stock.nextRechargeAt - now);
  return (
    <div className={`flex flex-col justify-between rounded-lg border bg-[#16233A] px-2.5 py-1.5 ${empty ? 'border-[#B3543F]' : 'border-[#263750]'}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wide text-[#9AA9BE]">Stock</span>
        <span className="text-xs font-black tabular-nums text-[#EEF3FA] lg:text-sm">{stock.available} / {stock.max}</span>
      </div>
      <div className="my-1 h-1.5 w-full overflow-hidden rounded-full bg-[#0B1220]">
        <div className="h-full bg-[#38BDF8] transition-[width] duration-300" style={{ width: `${(stock.available / stock.max) * 100}%` }} />
      </div>
      <p className="flex items-center gap-1 text-[10px] tabular-nums text-[#9AA9BE]">
        <Clock className="h-3 w-3" aria-hidden="true" />
        {empty ? `Vide — +5 dans ${formatMinutesLeft(left)}` : full ? 'Stock plein' : `+5 dans ${formatMinutesLeft(left)}`}
      </p>
    </div>
  );
}
