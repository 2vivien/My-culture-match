import { Queue, Worker } from 'bullmq';
import { env } from '../../../config/env';
import { logger } from '../../../middleware/logger';
import { recomputeCommunityQuality } from '../data/community-quality.aggregate';

export const COMMUNITY_QUALITY_QUEUE = 'community.quality';

export const communityQualityQueue = new Queue(COMMUNITY_QUALITY_QUEUE, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: { attempts: 3, backoff: { type: 'exponential', delay: 5_000 }, removeOnComplete: 100, removeOnFail: 1_000 },
});

let worker: Worker | null = null;

export function startCommunityQualityWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(COMMUNITY_QUALITY_QUEUE, async () => { await recomputeCommunityQuality(); }, {
    connection: { url: env.REDIS_URL }, concurrency: 1,
  });
  worker.on('failed', (job, err) => logger.error({ jobId: job?.id, err: { message: err.message } }, 'agrégat qualité communauté échoué'));
  return worker;
}

/** Batch nocturne 03h00 UTC (job unique idempotent, après le batch culture à 02h00). */
export async function scheduleNightlyCommunityQuality(): Promise<void> {
  await communityQualityQueue.add('nightly', {}, { repeat: { pattern: '0 3 * * *' }, jobId: 'community-quality-nightly' });
}

export async function closeCommunityQualityQueue(): Promise<void> {
  await worker?.close();
  await communityQualityQueue.close();
}
