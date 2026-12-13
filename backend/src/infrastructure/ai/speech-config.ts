/**
 * #349-c — Configuration de la voix, lue à l'appel. Fournisseur non choisi à ce jour : le plan
 * demande de mesurer coût et latence sur 20 enregistrements réels avant de trancher. L'adaptateur
 * « OpenAI-compatible » couvre les services qui exposent /audio/transcriptions et /audio/speech.
 *
 * STT_PROVIDER (openai_compatible | fake), STT_MODEL, STT_BASE_URL, STT_API_KEY, STT_TIMEOUT_MS ;
 * TTS_PROVIDER, TTS_MODEL, TTS_VOICE, TTS_BASE_URL, TTS_API_KEY. Absent = fonction désactivée (503).
 */
import { z } from 'zod';
import { createFakeStt } from './stt/fake';
import { createOpenAiCompatibleStt } from './stt/openai-compatible';
import type { SpeechToText } from './stt/speech-to-text';
import { createFakeTts } from './tts/fake';
import { createOpenAiCompatibleTts } from './tts/openai-compatible';
import type { TextToSpeech } from './tts/text-to-speech';

const blank = (v: unknown) => (v === '' ? undefined : v);
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(blank, s.optional());
export const speechEnvSchema = z.object({
  STT_PROVIDER: opt(z.enum(['openai_compatible', 'fake'])),
  STT_MODEL: opt(z.string().min(1)),
  STT_BASE_URL: opt(z.string().url()),
  STT_API_KEY: opt(z.string().min(1)),
  STT_TIMEOUT_MS: opt(z.coerce.number().int().min(1000).max(120_000)),
  TTS_PROVIDER: opt(z.enum(['openai_compatible', 'fake'])),
  TTS_MODEL: opt(z.string().min(1)),
  TTS_VOICE: opt(z.string().min(1)),
  TTS_BASE_URL: opt(z.string().url()),
  TTS_API_KEY: opt(z.string().min(1)),
});

export const DEFAULT_STT_TIMEOUT_MS = 20_000;

const read = (source: NodeJS.ProcessEnv) => {
  const parsed = speechEnvSchema.safeParse(source);
  return parsed.success ? parsed.data : {};
};

export function createSpeechToText(source: NodeJS.ProcessEnv = process.env): { stt: SpeechToText; timeoutMs: number } | null {
  const env = read(source);
  const timeoutMs = env.STT_TIMEOUT_MS ?? DEFAULT_STT_TIMEOUT_MS;
  if (env.STT_PROVIDER === 'fake') return { stt: createFakeStt(), timeoutMs };
  if (env.STT_PROVIDER === 'openai_compatible' && env.STT_MODEL && env.STT_API_KEY) {
    return { stt: createOpenAiCompatibleStt({ model: env.STT_MODEL, apiKey: env.STT_API_KEY, baseUrl: env.STT_BASE_URL }), timeoutMs };
  }
  return null;
}

export function createTextToSpeech(source: NodeJS.ProcessEnv = process.env): TextToSpeech | null {
  const env = read(source);
  if (env.TTS_PROVIDER === 'fake') return createFakeTts();
  if (env.TTS_PROVIDER === 'openai_compatible' && env.TTS_MODEL && env.TTS_API_KEY) {
    return createOpenAiCompatibleTts({ model: env.TTS_MODEL, apiKey: env.TTS_API_KEY, baseUrl: env.TTS_BASE_URL, voice: env.TTS_VOICE });
  }
  return null;
}
