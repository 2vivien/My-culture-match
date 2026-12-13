/**
 * #349-c — Port de transcription. L'audio est passé en mémoire et n'est jamais écrit
 * (ni disque, ni base, ni stockage objet) : seul le texte revient, revu par l'utilisateur.
 */
export type SttAudio = { bytes: Uint8Array; mime: string; filename: string };
export type SttRequest = { audio: SttAudio; lang?: string; timeoutMs: number };
export type SttErrorKind = 'timeout' | 'unavailable' | 'invalid_output';
export type SttResult =
  | { ok: true; text: string; lang?: string; durationMs?: number; latencyMs: number }
  | { ok: false; error: { kind: SttErrorKind; status?: number }; latencyMs: number };

export interface SpeechToText {
  readonly provider: string;
  readonly model: string;
  transcribe(req: SttRequest): Promise<SttResult>;
}
