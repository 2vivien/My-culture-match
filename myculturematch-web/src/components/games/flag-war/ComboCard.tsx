export function ComboCard({ step }: { step: number }) {
  return (
    <div className="flex flex-col justify-between rounded-lg border border-[#263750] bg-[#16233A] px-2.5 py-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wide text-[#9AA9BE]">Série de 4</span>
        <span className="text-[10px] font-bold text-[#7FD6AE]">+2 bonus</span>
      </div>
      <div className="my-1 flex items-center gap-1">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`flex h-5 flex-1 items-center justify-center rounded-md text-[10px] font-black tabular-nums ${
            n <= step ? 'bg-[#3FB68B] text-[#0B1220]' : 'border border-[#263750] bg-[#0B1220] text-[#9AA9BE]'}`}>{n}</span>
        ))}
      </div>
      <p className="truncate text-[9px] text-[#9AA9BE] lg:text-[10px]">Rythme ≥ 0,7 s entre poses · trop rapide = repart à 1</p>
    </div>
  );
}
