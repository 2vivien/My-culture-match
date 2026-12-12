import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, GeometryObject } from 'geojson';
import type { CountryScore } from '@/src/services/flagWar';
import { useWorldTopo } from './useWorldTopo';

export interface MapPath { numeric: string; iso: string | null; d: string; }
export interface CenterSignal { iso: string; scale: number; nonce: number; }
interface Transform { k: number; x: number; y: number; }

export function useFlagWarMap(countries: CountryScore[], centerSignal: CenterSignal | null) {
  const { containerRef, size, topo, mapError } = useWorldTopo();
  const dragRef = useRef<{ startX: number; startY: number; orig: Transform } | null>(null);
  const [transform, setTransform] = useState<Transform>({ k: 1, x: 0, y: 0 });

  const projection = useMemo(() => geoNaturalEarth1()
    .scale(Math.min(size.w / 5.4, size.h / 2.8))
    .translate([size.w / 2, size.h / 2.05]), [size]);

  const paths = useMemo<MapPath[]>(() => {
    if (!topo) return [];
    const fc = feature(topo, 'countries') as unknown as FeatureCollection<GeometryObject>;
    const path = geoPath(projection);
    const byNumeric = new Map(countries.map((c) => [c.numeric, c.iso]));
    return fc.features.map((f) => {
      const numeric = String(f.id ?? '').padStart(3, '0');
      return { numeric, iso: byNumeric.get(numeric) ?? null, d: path(f) ?? '' };
    });
  }, [topo, projection, countries]);

  const project = useCallback((lon: number, lat: number): [number, number] | null => {
    const pt = projection([lon, lat]);
    return pt ? [pt[0] * transform.k + transform.x, pt[1] * transform.k + transform.y] : null;
  }, [projection, transform]);

  const centerOn = useCallback((iso: string, scale: number) => {
    const country = countries.find((c) => c.iso === iso);
    const pt = country ? projection([country.lon, country.lat]) : null;
    if (!country || !pt) return;
    setTransform({ k: scale, x: size.w / 2 - pt[0] * scale, y: size.h / 2 - pt[1] * scale });
  }, [countries, projection, size]);

  const centerRef = useRef(centerOn);
  centerRef.current = centerOn;
  useEffect(() => {
    if (centerSignal) centerRef.current(centerSignal.iso, centerSignal.scale);
    // Déclenché uniquement par un nouveau signal de centrage, jamais par un rafraîchissement de données.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centerSignal?.nonce]);

  const zoomBy = (factor: number) => setTransform((t) => {
    const k = Math.min(14, Math.max(1, t.k * factor));
    const cx = size.w / 2; const cy = size.h / 2;
    return { k, x: cx - (cx - t.x) * (k / t.k), y: cy - (cy - t.y) * (k / t.k) };
  });
  const onWheel = (e: ReactWheelEvent) => zoomBy(e.deltaY < 0 ? 1.18 : 0.85);
  const onPointerDown = (e: ReactPointerEvent) => {
    dragRef.current = { startX: e.clientX, startY: e.clientY, orig: transform };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (drag) setTransform({ ...drag.orig, x: drag.orig.x + e.clientX - drag.startX, y: drag.orig.y + e.clientY - drag.startY });
  };

  return {
    containerRef, paths, transform, project, zoomBy,
    onWheel, onPointerDown, onPointerMove,
    endDrag: () => { dragRef.current = null; },
    mapError, topoReady: topo !== null,
  };
}
