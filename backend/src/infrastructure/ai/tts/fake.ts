/** #349-c — Synthèse factice : quelques octets constants, aucun appel réseau. */
import type { TextToSpeech, TtsResult } from './text-to-speech';

export function createFakeTts(): TextToSpeech {
  return {
    provider: 'fake', model: 'fake-tts',
    synthesize: async (): Promise<TtsResult> => ({ ok: true, audio: new Uint8Array([0x49, 0x44, 0x33]), mime: 'audio/mpeg', latencyMs: 0 }),
  };
}
