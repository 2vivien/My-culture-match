/** Squelette initial sombre : aucun flash blanc pendant la première synchronisation (§18). */
export function LoadingSkeleton() {
  const block = 'rounded-lg bg-[#16233A] motion-safe:animate-pulse';
  return (
    <div className="flex h-full min-h-[420px] flex-col gap-3 bg-[#0B1220] p-4" role="status" aria-label="Chargement de Flag Wars">
      <div className={`${block} h-12 w-full`} />
      <div className={`${block} flex flex-1 items-center justify-center`}>
        <p className="text-sm font-semibold text-[#9AA9BE]">Chargement du prototype Flag Wars (simulation locale)…</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className={`${block} h-16`} /><div className={`${block} h-16`} /><div className={`${block} h-16`} />
      </div>
    </div>
  );
}
