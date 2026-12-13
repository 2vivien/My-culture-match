/**
 * #349-c — Voix de l'agent. La transcription n'est qu'un autre moyen d'écrire un message :
 * le texte revient dans le champ de saisie, modifiable, et ne part qu'à l'envoi par l'utilisateur.
 * L'audio reste en mémoire le temps de l'appel : jamais écrit sur disque, en base ou en stockage.
 */
import { env } from '../../config/env';
import { createSpeechToText, createTextToSpeech } from '../../infrastructure/ai/speech-config';
import { redis } from '../../infrastructure/redis';
import { logger } from '../../middleware/logger';
import { AppError } from '../../shared/utils/AppError';
import { getOwnedMessage } from './agent.repository';
import { consumeAgentQuota } from './agent.quota';

export const MAX_AUDIO_BYTES = 5 * 1024 * 1024;
export const MAX_AUDIO_MS = 60_000;
export const AUDIO_MIME_TYPES = ['audio/webm', 'audio/ogg'] as const;

export type TranscriptionDto = { text: string; lang: string | null; durationMs: number; sttStatus: 'ok' | 'partial' | 'failed'; provider: string };

/** Type MIME sans paramètres (« audio/webm;codecs=opus » → « audio/webm »). */
export const baseMime = (mime: string) => mime.split(';')[0]!.trim().toLowerCase();

const sttQuotaKey = (userId: string, now: Date) => `agent:stt:${userId}:${now.toISOString().slice(0, 10)}`;

/** Quota dédié `stt` par utilisateur et par jour : consommé avant l'appel, rendu si le fournisseur échoue. */
async function consumeSttQuota(userId: string, now = new Date()): Promise<() => Promise<void>> {
  const key = sttQuotaKey(userId, now);
  const used = await redis.incr(key);
  if (used === 1) await redis.expire(key, 86_400 + 60);
  if (used > env.AGENT_STT_DAILY_LIMIT) {
    await redis.decr(key);
    throw new AppError(429, 'STT_QUOTA_EXCEEDED', 'Limite de dictées atteinte pour aujourd’hui');
  }
  return async () => { await redis.decr(key); };
}

export async function transcribeForUser(userId: string, input: { bytes: Uint8Array; mime: string; durationMs?: number; lang?: string }): Promise<TranscriptionDto> {
  const mime = baseMime(input.mime);
  if (!(AUDIO_MIME_TYPES as readonly string[]).includes(mime)) throw new AppError(415, 'AUDIO_TYPE_UNSUPPORTED', 'Format audio non pris en charge (webm ou ogg)');
  if (input.bytes.byteLength === 0) throw AppError.badRequest('Enregistrement vide', 'AUDIO_EMPTY');
  if (input.bytes.byteLength > MAX_AUDIO_BYTES) throw new AppError(413, 'AUDIO_TOO_LARGE', 'Enregistrement trop lourd (5 Mo au plus)');
  if (input.durationMs !== undefined && input.durationMs > MAX_AUDIO_MS) throw new AppError(413, 'AUDIO_TOO_LONG', 'Enregistrement trop long (60 s au plus)');

  const configured = createSpeechToText();
  if (!configured) throw new AppError(503, 'STT_UNAVAILABLE', 'La dictée n’est pas disponible pour le moment');
  const refund = await consumeSttQuota(userId);
  const result = await configured.stt.transcribe({
    audio: { bytes: input.bytes, mime, filename: `dictee.${mime === 'audio/ogg' ? 'ogg' : 'webm'}` },
    lang: input.lang, timeoutMs: configured.timeoutMs,
  });
  if (!result.ok) {
    await refund();
    logger.warn({ provider: configured.stt.provider, kind: result.error.kind, latencyMs: result.latencyMs }, 'transcription en échec');
    throw new AppError(503, 'STT_UNAVAILABLE', 'La dictée n’a pas abouti, réessaie ou écris ton message');
  }
  const durationMs = result.durationMs ?? input.durationMs ?? 0;
  if (durationMs > MAX_AUDIO_MS) throw new AppError(413, 'AUDIO_TOO_LONG', 'Enregistrement trop long (60 s au plus)');
  logger.info({ provider: configured.stt.provider, latencyMs: result.latencyMs, durationMs }, 'transcription');
  return {
    text: result.text, lang: result.lang ?? input.lang ?? null, durationMs,
    sttStatus: result.text ? 'ok' : 'failed', provider: configured.stt.provider,
  };
}

/** Lecture d'un message de l'agent à voix haute : rien n'est stocké, aucun état ne change. */
export async function speakMessage(userId: string, messageId: string): Promise<{ audio: Uint8Array; mime: string }> {
  const message = await getOwnedMessage(userId, messageId);
  if (!message || message.role !== 'assistant') throw AppError.notFound('Message introuvable', 'AGENT_MESSAGE_NOT_FOUND');
  const tts = createTextToSpeech();
  if (!tts) throw new AppError(503, 'TTS_UNAVAILABLE', 'La lecture vocale n’est pas disponible');
  const refund = await consumeAgentQuota('tts', userId);
  const result = await tts.synthesize({ text: message.content, timeoutMs: 20_000 });
  if (!result.ok) await refund();
  if (!result.ok) throw new AppError(503, 'TTS_UNAVAILABLE', 'La lecture vocale n’a pas abouti');
  return { audio: result.audio, mime: result.mime };
}
