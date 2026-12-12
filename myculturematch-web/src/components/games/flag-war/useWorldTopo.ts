import { useEffect, useRef, useState } from 'react';
import { feature } from 'topojson-client';

// TopoJSON bundlé en local (public/maps/, world-atlas countries-110m) : aucun CDN,
// la carte se charge sur la même origine que l'app, réseau externe ou non.
const WORLD_URL = `${import.meta.env.BASE_URL}maps/countries-110m.json`;
export type TopoJson = Parameters<typeof feature>[0];

/** Taille du conteneur + chargement du TopoJSON mondial local (échec de chargement = état hors-ligne propre). */
export function useWorldTopo() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [topo, setTopo] = useState<TopoJson | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(WORLD_URL)
      .then((r) => { if (!r.ok) throw new Error('topojson'); return r.json() as Promise<TopoJson>; })
      .then((data) => { if (!cancelled) setTopo(data); })
      .catch(() => { if (!cancelled) setMapError(true); });
    return () => { cancelled = true; };
  }, []);

  return { containerRef, size, topo, mapError };
}
