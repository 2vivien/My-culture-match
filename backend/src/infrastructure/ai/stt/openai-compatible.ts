/** #349-c — Transcription « OpenAI-compatible » (POST {baseUrl}/audio/transcriptions, multipart). */
import type { SpeechToText, SttRequest, SttResult } from './speech-to-text';

export type OpenAiCompatibleSttConfig = { model: string; apiKey: string; baseUrl?: string };

export function createOpenAiCompatibleStt(config: OpenAiCompatibleSttConfig): SpeechToText {
  const baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
  return {
    provider: 'openai_compatible',
    model: config.model,
    async transcribe(req: SttRequest): Promise<SttResult> {
      const started = Date.now();
      const form = new FormData();
      form.append('file', new Blob([req.audio.bytes], { type: req.audio.mime }), req.audio.filename);
      form.append('model', config.model);
      form.append('response_format', 'verbose_json');
      if (req.lang) form.append('language', req.lang);
      try {
        const response = await fetch(`${baseUrl}/audio/transcriptions`, {
          method: 'POST', headers: { Authorization: `Bearer ${config.apiKey}` }, body: form, signal: AbortSignal.timeout(req.timeoutMs),
        });
        const latencyMs = Date.now() - started;
        if (!response.ok) return { ok: false, error: { kind: 'unavailable', status: response.status }, latencyMs };
        const data = await response.json() as { text?: unknown; language?: unknown; duration?: unknown };
        if (typeof data.text !== 'string') return { ok: false, error: { kind: 'invalid_output' }, latencyMs };
        return {
          ok: true, text: data.text.trim(), latencyMs,
          ...(typeof data.language === 'string' ? { lang: data.language } : {}),
          ...(typeof data.duration === 'number' ? { durationMs: Math.round(data.duration * 1000) } : {}),
        };
      } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        return { ok: false, error: { kind: timedOut ? 'timeout' : 'unavailable' }, latencyMs: Date.now() - started };
      }
    },
  };
}
