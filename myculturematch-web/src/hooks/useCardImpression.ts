/**
 * #350-b — Rendu et vue d'une carte de sélection Love.
 * `ui_rendered` au montage ; `seen` quand la carte est visible à 50 % pendant 1 s d'affilée.
 */
import { useEffect, useRef } from 'react';
import { trackLoveImpression } from '../lib/loveImpressions';

export const SEEN_RATIO = 0.5;
export const SEEN_DELAY_MS = 1000;

export function useCardImpression<T extends Element>(snapshotId: string | undefined, candidateId: string, rank?: number) {
  const ref = useRef<T | null>(null);

  useEffect(() => {
    if (!snapshotId) return;
    trackLoveImpression(snapshotId, candidateId, 'ui_rendered', rank);
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry && entry.isIntersecting && entry.intersectionRatio >= SEEN_RATIO) {
        timer ??= setTimeout(() => {
          trackLoveImpression(snapshotId, candidateId, 'seen', rank);
          observer.disconnect();
        }, SEEN_DELAY_MS);
      } else if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }, { threshold: [0, SEEN_RATIO] });
    observer.observe(node);
    return () => { if (timer) clearTimeout(timer); observer.disconnect(); };
  }, [snapshotId, candidateId, rank]);

  return ref;
}
