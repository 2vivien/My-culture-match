import type { FlagWarToast } from '@/src/hooks/useFlagWarState';

const TONES: Record<FlagWarToast['tone'], string> = {
  info: 'border-[#263750] bg-[#16233A] text-[#EEF3FA]',
  success: 'border-[#2F6B4F] bg-[#10261C] text-[#7FD6AE]',
  error: 'border-[#7A3730] bg-[#2B1412] text-[#F2A49B]',
  gold: 'border-[#8A6414] bg-[#2B2008] text-[#F2C14E]',
};

export function FlagWarToastView({ toast }: { toast: FlagWarToast | null }) {
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-20 z-[70] w-max max-w-[92vw] -translate-x-1/2" role="status">
      <p className={`rounded-lg border px-4 py-2 text-center text-xs font-semibold shadow-sm ${TONES[toast.tone]}`}>
        {toast.message}
      </p>
    </div>
  );
}
