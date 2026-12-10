import { clamp01 } from './normalize';

/** D = part des événements à venir visibles dans le bucket du viewer ; 0,5 sans consentement ni événement. */
export function distanceFit(locationConsent: boolean, eventsSameBucket: number, eventsTotal: number): number {
  if (!locationConsent || eventsTotal <= 0) return 0.5;
  return clamp01(eventsSameBucket / eventsTotal);
}
