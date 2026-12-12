import type { CountryScore, EffectEvent, Inventory } from '@/src/services/flagWar';
import { MapBadges } from './MapBadges';
import { MapControls } from './MapControls';
import { MapEffects } from './MapEffects';
import { MapPaths } from './MapPaths';
import { OfflineCountries } from './OfflineCountries';
import { useFlagWarMap } from './useFlagWarMap';
import type { CenterSignal } from './useFlagWarMap';

interface MapProps {
  countries: CountryScore[]; playerIso: string; effects: EffectEvent[]; inventory: Inventory | null;
  now: number; centerSignal: CenterSignal | null;
  onSelectCountry: (iso: string) => void; onInspectCountry: (iso: string) => void; onCenterPlayer: () => void;
}

export function FlagWarMap(p: MapProps) {
  const map = useFlagWarMap(p.countries, p.centerSignal);
  const top3 = new Set([...p.countries].sort((a, b) => b.weekly - a.weekly).slice(0, 3).map((c) => c.iso));
  const byIso = new Map(p.countries.map((c) => [c.iso, c]));

  return (
    <section className="relative h-full min-h-0 flex-1 overflow-hidden bg-[#0B182C]">
      <div ref={map.containerRef} className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
        onWheel={map.onWheel} onPointerDown={map.onPointerDown}
        onPointerMove={map.onPointerMove} onPointerUp={map.endDrag}>
        {map.mapError ? (
          <OfflineCountries countries={p.countries} onSelectCountry={p.onSelectCountry} />
        ) : (
          <>
            <MapPaths paths={map.paths} byIso={byIso} playerIso={p.playerIso} top3={top3}
              transform={map.transform} onInspectCountry={p.onInspectCountry} />
            {!map.topoReady && (
              <p className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-xs font-semibold text-[#9AA9BE]">
                Chargement de la carte…
              </p>
            )}
            <MapBadges countries={p.countries} playerIso={p.playerIso} now={p.now} zoomK={map.transform.k}
              goldenMastEquipped={p.inventory?.equippedCosmetics.golden_mast ?? false}
              project={map.project} onSelectCountry={p.onSelectCountry} />
            <MapEffects effects={p.effects} countries={p.countries} project={map.project}
              shockwaveEquipped={p.inventory?.equippedCosmetics.shockwave ?? false}
              sparksEquipped={p.inventory?.equippedCosmetics.sparks ?? false} />
          </>
        )}
      </div>
      <MapControls onZoom={map.zoomBy} onCenterPlayer={p.onCenterPlayer} />
    </section>
  );
}
