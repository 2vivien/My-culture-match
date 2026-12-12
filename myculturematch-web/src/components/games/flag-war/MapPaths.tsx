import type { CountryScore } from '@/src/services/flagWar';
import { activityColor } from '@/src/services/flagWar';
import type { MapPath } from './useFlagWarMap';

interface PathsProps {
  paths: MapPath[]; byIso: Map<string, CountryScore>; playerIso: string; top3: Set<string>;
  transform: { k: number; x: number; y: number };
  onInspectCountry: (iso: string) => void;
}

/** Frontières solides : couleur d’activité du pays, or fin pour le joueur, contour clair pour le top 3. */
export function MapPaths(p: PathsProps) {
  return (
    <svg className="block h-full w-full" role="img" aria-label="Carte mondiale des drapeaux">
      <g transform={`translate(${p.transform.x}, ${p.transform.y}) scale(${p.transform.k})`}>
        {p.paths.map((path) => {
          const country = path.iso ? p.byIso.get(path.iso) : undefined;
          const isPlayer = path.iso === p.playerIso;
          const isTop3 = path.iso ? p.top3.has(path.iso) : false;
          return (
            <path key={path.numeric} d={path.d} vectorEffect="non-scaling-stroke"
              fill={country ? activityColor(country.color, country.heat) : '#16233A'}
              stroke={isPlayer ? '#E8A33D' : isTop3 ? '#DCE7F5' : '#2A3C5C'}
              strokeWidth={isPlayer ? 1.5 : isTop3 ? 0.9 : 0.45}
              onClick={path.iso ? () => p.onInspectCountry(path.iso as string) : undefined}
              className={path.iso ? 'cursor-pointer' : undefined}>
              <title>{country ? `${country.name} (${country.iso})` : 'Pays'}</title>
            </path>
          );
        })}
      </g>
    </svg>
  );
}
