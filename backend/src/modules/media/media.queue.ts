import { Queue, Worker } from 'bullmq';
import sharp from 'sharp';
import { env } from '../../config/env';
import { mediaBucket, minio } from '../../infrastructure/minio';
import { redis } from '../../infrastructure/redis';
import { logger } from '../../middleware/logger';
import { MAGIC_HEAD_BYTES, matchesDeclaredType, maxBytesFor } from '../uploads/file-validation';
import type { MediaObjectStat } from '../messages/media-validation';

export const MEDIA_QUEUE_NAME = 'media.process';

/** Job de traitement média (thumbnail / validation). */
export interface MediaProcessJob {
  uploadId: string;
  userId: string;
  objectKey: string;
  contentType: string;
  size: number;
  purpose: string;
  /** Point focal du cadrage avatar, en proportions 0–1 de l'image source. */
  focalPoint?: { x: number; y: number };
}

/** File BullMQ — traitement post-upload. */
export const mediaQueue = new Queue<MediaProcessJob>(MEDIA_QUEUE_NAME, {
  connection: { url: env.REDIS_URL },
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5_000 },
    removeOnComplete: 1_000,
    removeOnFail: 5_000,
  },
});

export async function enqueueMediaProcess(job: MediaProcessJob): Promise<void> {
  await mediaQueue.add('process', job);
}

const doneKey = (uploadId: string) => `media:done:${uploadId}`;
const failedKey = (uploadId: string) => `media:failed:${uploadId}`;
const DONE_TTL = 24 * 60 * 60; // 24h

/** Message d'échec du traitement, si le worker a définitivement échoué. */
export async function getMediaProcessFailure(uploadId: string): Promise<{ userId: string; message: string } | null> {
  const raw = await redis.get(failedKey(uploadId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as { userId: string; message: string };
  } catch {
    return null;
  }
}

export interface ProcessResult {
  uploadId: string;
  userId: string;
  objectKey: string;
  contentType: string;
  /** Taille réelle de l'objet, mesurée par le worker (jamais la valeur client). */
  size: number;
  purpose: string;
  thumbKey: string | null;
  mainKey: string | null;
  avatarKey: string | null;
  focalPoint?: { x: number; y: number };
  width: number | null;
  height: number | null;
  /** ETag de l'objet original au moment du traitement (pour détecter un remplacement). */
  etag?: string | null;
  status: 'done';
}

/** Récupère le résultat de traitement d'un upload (null si absent/illisible). */
export async function getMediaProcessResult(uploadId: string): Promise<ProcessResult | null> {
  const raw = await redis.get(doneKey(uploadId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ProcessResult;
  } catch {
    return null;
  }
}

/** Stat de l'objet dans le bucket média (null si absent/illisible). */
export async function statMediaObject(objectKey: string): Promise<MediaObjectStat | null> {
  try {
    const stat = await minio.statObject(mediaBucket, objectKey);
    return { size: Number(stat.size), etag: stat.etag ?? null };
  } catch {
    return null;
  }
}

const IMAGE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic']);

/**
 * Traitement d'un job media.process :
 * - images : génère une miniature 400px (Sharp) stockée sous thumbs/…
 * - vidéos/audio : valide le fichier (metadata) — transcodage FFmpeg prévu
 *   dans une phase ultérieure.
 */
async function processJob(job: MediaProcessJob): Promise<void> {
  const { uploadId, objectKey, contentType } = job;

  let thumbKey: string | null = null;
  let mainKey: string | null = null;
  let avatarKey: string | null = null;
  let width: number | null = null;
  let height: number | null = null;

  await redis.del(failedKey(uploadId));

  // Le stat est pris AVANT la lecture : l'ETag enregistré correspond ainsi
  // exactement au corps traité, pas à un éventuel écrasement concurrent.
  const stat = await minio.statObject(mediaBucket, objectKey);
  const file = await minio.getObject(mediaBucket, objectKey);
  const chunks: Buffer[] = [];
  for await (const chunk of file) {
    if (typeof chunk === 'string') chunks.push(Buffer.from(chunk));
    else chunks.push(chunk as Buffer);
  }
  const body = Buffer.concat(chunks);
  if (body.length !== Number(stat.size)) {
    throw new Error(`Objet remplacé pendant le traitement : ${objectKey}`);
  }

  // Défense en profondeur : le worker ne traite jamais un objet qui n'a pas
  // été validé, même si un job est réémis directement dans la file.
  if (body.length === 0 || body.length > maxBytesFor(contentType, job.purpose)) {
    throw new Error(`Objet invalide ou trop volumineux : ${objectKey}`);
  }
  if (!matchesDeclaredType(contentType, body.subarray(0, MAGIC_HEAD_BYTES))) {
    throw new Error(`Type réel différent du type annoncé : ${objectKey}`);
  }

  if (IMAGE_CONTENT_TYPES.has(contentType)) {
    const segments = objectKey.split('/');
    const dir = segments.slice(0, -1).join('/');
    const base = (segments.at(-1) ?? 'file').replace(/\.[^.]+$/, '');
    const sharpOptions = { failOn: 'error' as const, limitInputPixels: 100_000_000 };

    const image = sharp(body, sharpOptions).rotate();
    const metadata = await image.metadata();
    width = metadata.width ?? null;
    height = metadata.height ?? null;

    // Variante principale optimisée, en plus de la miniature.
    const main = await image
      .clone()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    mainKey = `${dir}/${base}-main.webp`;
    await minio.putObject(mediaBucket, mainKey, main, main.length, { 'content-type': 'image/webp' });

    const thumb = await image
      .clone()
      .resize({ width: 400, withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    thumbKey = `thumbs/${dir}/thumb.webp`;
    await minio.putObject(mediaBucket, thumbKey, thumb, thumb.length, { 'content-type': 'image/webp' });

    // Cadrage carré pour les avatars, centré sur le point focal transmis.
    if (job.purpose === 'avatar' && width && height) {
      const side = Math.min(width, height);
      const focal = job.focalPoint ?? { x: 0.5, y: 0.5 };
      const left = Math.max(0, Math.min(width - side, Math.round(focal.x * width - side / 2)));
      const top = Math.max(0, Math.min(height - side, Math.round(focal.y * height - side / 2)));
      const cropped = await image
        .clone()
        .extract({ left, top, width: side, height: side })
        .resize(512, 512)
        .webp({ quality: 85 })
        .toBuffer();
      avatarKey = `${dir}/${base}-crop.webp`;
      await minio.putObject(mediaBucket, avatarKey, cropped, cropped.length, { 'content-type': 'image/webp' });
    }
  } else {
    // vidéo/audio : pas de transcodage disponible — on valide et on garde l'objet
    if (body.length === 0) {
      throw new Error(`Objet vide : ${objectKey}`);
    }
  }

  const result: ProcessResult = {
    uploadId,
    userId: job.userId,
    objectKey,
    contentType,
    size: body.length,
    purpose: job.purpose,
    thumbKey,
    mainKey,
    avatarKey,
    focalPoint: job.focalPoint,
    width,
    height,
    etag: stat.etag ?? null,
    status: 'done',
  };
  await redis.set(doneKey(uploadId), JSON.stringify(result), 'EX', DONE_TTL);
}

// ── Worker BullMQ ──────────────────────────────────────────
let worker: Worker<MediaProcessJob> | null = null;

export function startMediaWorker(): Worker<MediaProcessJob> {
  if (worker) return worker;

  worker = new Worker<MediaProcessJob>(
    MEDIA_QUEUE_NAME,
    async (job) => {
      logger.info({ jobId: job.id, objectKey: job.data.objectKey }, 'traitement média');
      await processJob(job.data);
    },
    { connection: { url: env.REDIS_URL }, concurrency: 2 },
  );

  worker.on('failed', async (job, err) => {
    logger.error({ jobId: job?.id, err: { message: err.message } }, 'traitement média échoué');
    if (job) {
      try {
        await redis.set(
          failedKey(job.data.uploadId),
          JSON.stringify({ userId: job.data.userId, message: err.message }),
          'EX',
          DONE_TTL,
        );
      } catch (cacheError) {
        logger.error({ err: { message: String(cacheError) } }, 'impossible d’enregistrer l’échec média');
      }
    }
  });

  return worker;
}

export async function closeMediaQueue(): Promise<void> {
  await worker?.close();
  await mediaQueue.close();
}
