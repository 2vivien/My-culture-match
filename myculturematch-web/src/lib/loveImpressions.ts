/**
 * #350-b — File d'impressions Love : regroupe rendu, vue et ouverture de fiche par sélection et
 * les envoie par lot (au plus 50) après un court délai, ou dès que l'onglet passe en arrière-plan.
 * Un même événement n'est mis en file qu'une fois par session ; le serveur reste idempotent.
 * Ces événements sont de confiance moyenne : un échec d'envoi est abandonné sans réessai.
 */
import { loveService, type LoveImpressionEvent } from '../services/loveService';

export const IMPRESSIONS_FLUSH_DELAY_MS = 1500;
const MAX_BATCH = 50;

const sent = new Set<string>();
const queues = new Map<string, LoveImpressionEvent[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

export function flushLoveImpressions(): void {
  if (timer) { clearTimeout(timer); timer = null; }
  for (const [snapshotId, events] of queues) {
    queues.delete(snapshotId);
    for (let i = 0; i < events.length; i += MAX_BATCH) {
      void loveService.reportImpressions(snapshotId, events.slice(i, i + MAX_BATCH)).catch(() => undefined);
    }
  }
}

export function trackLoveImpression(snapshotId: string, candidateId: string, event: LoveImpressionEvent['event'], rank?: number): void {
  const key = `${event}:${snapshotId}:${candidateId}`;
  if (sent.has(key)) return;
  sent.add(key);
  const queue = queues.get(snapshotId) ?? [];
  queue.push({ candidateId, event, ...(rank && rank > 0 ? { rank } : {}), clientTs: new Date().toISOString() });
  queues.set(snapshotId, queue);
  if (!timer) timer = setTimeout(flushLoveImpressions, IMPRESSIONS_FLUSH_DELAY_MS);
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushLoveImpressions(); });
}
