import { Crown, Flag, Zap } from 'lucide-react';
import type { LiveFeedItem } from '@/src/services/flagWar';

const KIND_STYLE = {
  standard: { icon: Flag, color: 'text-[#7DD3FC]' },
  flash: { icon: Zap, color: 'text-[#F5A35C]' },
  grand: { icon: Crown, color: 'text-[#F2C14E]' },
} as const;

export function LiveFeed({ items, variant }: { items: LiveFeedItem[]; variant: 'panel' | 'ticker' }) {
  if (variant === 'ticker') {
    return (
      <div className="flex h-8 items-center gap-2 border-t border-[#263750] bg-[#0B1220] px-3 lg:hidden">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E5534B] motion-safe:animate-pulse" aria-hidden="true" />
        <p className="truncate text-[11px] font-medium tabular-nums text-[#9AA9BE]">
          {items.slice(0, 4).map((f) => `${f.name} +${f.delta}`).join(' · ') || 'Activité mondiale'}
        </p>
      </div>
    );
  }
  return (
    <div className="flex h-[190px] flex-col border-t border-[#263750] bg-[#0B182C] p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#9AA9BE]">
          <span className="h-2 w-2 rounded-full bg-[#E5534B] motion-safe:animate-pulse" aria-hidden="true" />
          Activité en direct
        </h3>
        <span className="text-[10px] tabular-nums text-[#9AA9BE]">Tick 1,5 s</span>
      </div>
      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto flagwar-scroll pr-1">
        {items.slice(0, 6).map((f, i) => {
          const Icon = KIND_STYLE[f.kind].icon;
          return (
            <div key={`${f.iso}-${i}`} className="flex items-center justify-between rounded-md border border-[#263750] bg-[#111C2E] px-2.5 py-1.5 text-[11px]">
              <span className="flex min-w-0 items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 shrink-0 ${KIND_STYLE[f.kind].color}`} aria-hidden="true" />
                <span className="truncate font-bold text-[#EEF3FA]">{f.name}</span>
                {f.comboBonus > 0 && <span className="text-[#7FD6AE]">(série +2)</span>}
              </span>
              <span className={`font-black tabular-nums ${KIND_STYLE[f.kind].color}`}>+{f.delta}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
