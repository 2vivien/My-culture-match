/** #349-c — Port de synthèse vocale (optionnel). Le flux audio est rendu tel quel, jamais stocké. */
export type TtsRequest = { text: string; voice?: string; timeoutMs: number };
export type TtsResult =
  | { ok: true; audio: Uint8Array; mime: string; latencyMs: number }
  | { ok: false; error: { kind: 'timeout' | 'unavailable'; status?: number }; latencyMs: number };

export interface TextToSpeech {
  readonly provider: string;
  readonly model: string;
  synthesize(req: TtsRequest): Promise<TtsResult>;
}
