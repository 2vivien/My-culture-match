import { formatNumber } from '@/src/services/flagWar';
import type { ShareCardData } from '@/src/services/flagWar';
import { CountryFlag } from './CountryFlag';

export function ShareCardPreview({ data }: { data: ShareCardData }) {
  const duel = data.aboveName ? `À ${formatNumber(data.gap)} drapeaux du n°${data.rank - 1}` : 'Leader mondial n°1';
  return (
    <div className="w-full rounded-lg border-2 border-[#8A6414] bg-[#0B182C] p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-black tracking-wide text-[#F2C14E]">Flag Wars · EN DIRECT</span>
        <span className="rounded-md bg-[#16233A] px-2 py-0.5 text-[11px] font-bold text-[#9AA9BE]">{data.cupName}</span>
      </div>
      <div className="my-5 flex items-center gap-3.5">
        <CountryFlag iso={data.iso} className="text-5xl" />
        <div>
          <p className="text-xl font-black text-[#EEF3FA]">{data.countryName}</p>
          <p className="text-sm font-bold tabular-nums text-[#F2C14E]">Rang mondial : n°{data.rank} · {formatNumber(data.weeklyScore)} drapeaux</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-lg border border-[#263750] bg-[#16233A] p-3">
          <p className="text-[10px] font-bold uppercase text-[#9AA9BE]">Ton apport session</p>
          <p className="mt-0.5 text-lg font-black tabular-nums text-[#7DD3FC]">+{formatNumber(data.sessionContribution)}</p>
        </div>
        <div className="rounded-lg border border-[#263750] bg-[#16233A] p-3">
          <p className="text-[10px] font-bold uppercase text-[#9AA9BE]">Prochain rival</p>
          <p className="mt-1 text-sm font-black tabular-nums text-[#F5A35C]">{duel}{data.aboveName ? ` (${data.aboveName})` : ''}</p>
        </div>
      </div>
      <p className="mt-4 flex justify-between border-t border-[#263750] pt-3 text-[11px] text-[#9AA9BE]">
        <span>Flag Wars · Bataille mondiale</span><span className="font-bold text-[#7FD6AE]">100 % humains</span>
      </p>
    </div>
  );
}
