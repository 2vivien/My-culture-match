/** #349-c — Synthèse « OpenAI-compatible » (POST {baseUrl}/audio/speech, sortie mp3). */
import type { TextToSpeech, TtsRequest, TtsResult } from './text-to-speech';

export type OpenAiCompatibleTtsConfig = { model: string; apiKey: string; baseUrl?: string; voice?: string };

export function createOpenAiCompatibleTts(config: OpenAiCompatibleTtsConfig): TextToSpeech {
  const baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  return {
    provider: 'openai_compatible',
    model: config.model,
    async synthesize(req: TtsRequest): Promise<TtsResult> {
      const started = Date.now();
      try {
        const response = await fetch(`${baseUrl}/audio/speech`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: config.model, input: req.text, voice: req.voice ?? config.voice ?? 'alloy', response_format: 'mp3' }),
          signal: AbortSignal.timeout(req.timeoutMs),
        });
        const latencyMs = Date.now() - started;
        if (!response.ok) return { ok: false, error: { kind: 'unavailable', status: response.status }, latencyMs };
        return { ok: true, audio: new Uint8Array(await response.arrayBuffer()), mime: 'audio/mpeg', latencyMs };
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        return { ok: false, error: { kind: timedOut ? 'timeout' : 'unavailable' }, latencyMs: Date.now() - started };
      }
    },
  };
}
