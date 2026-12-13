/** #349-c — Transcription factice (tests, démo) : aucun appel réseau. */
import type { SpeechToText, SttRequest, SttResult } from './speech-to-text';

export function createFakeStt(respond: (req: SttRequest) => SttResult | Promise<SttResult> = () => ({ ok: true, text: 'transcription de test', lang: 'fr', latencyMs: 0 })): SpeechToText {
  return { provider: 'fake', model: 'fake-stt', transcribe: async (req) => respond(req) };
}
