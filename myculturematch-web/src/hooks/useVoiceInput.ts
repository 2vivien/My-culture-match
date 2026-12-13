import { useCallback, useEffect, useRef, useState } from 'react';
import { agentService } from '@/src/services/agentService';
import { ApiError } from '@/src/services/api';
import type { AgentAudioMeta } from '@/src/hooks/useAgentConversation';

/**
 * #349-c — Dictée d'un message : enregistrement (MediaRecorder, webm ou ogg, 60 s au plus),
 * transcription côté serveur, puis texte rendu pour relecture dans le champ de saisie.
 * Rien ne part sans l'envoi de l'utilisateur ; l'audio n'est gardé nulle part.
 */
export const MAX_RECORDING_MS = 60_000;

export type VoiceState = 'idle' | 'recording' | 'transcribing' | 'denied' | 'unsupported' | 'error';

const pickMime = (): 'audio/webm' | 'audio/ogg' | null => {
  if (typeof MediaRecorder === 'undefined') return null;
  if (MediaRecorder.isTypeSupported('audio/webm')) return 'audio/webm';
  if (MediaRecorder.isTypeSupported('audio/ogg')) return 'audio/ogg';
  return null;
};

export function useVoiceInput(onTranscript: (text: string, audio: AgentAudioMeta) => void) {
  const [state, setState] = useState<VoiceState>(() => (pickMime() && navigator.mediaDevices ? 'idle' : 'unsupported'));
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callback = useRef(onTranscript);
  callback.current = onTranscript;

  const release = () => {
    if (stopTimer.current) clearTimeout(stopTimer.current);
    recorder.current?.stream.getTracks().forEach((t) => t.stop());
    recorder.current = null;
  };
  useEffect(() => release, []);

  const start = useCallback(async () => {
    const mime = pickMime();
    if (!mime || !navigator.mediaDevices) { setState('unsupported'); return; }
    setError(null);
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch {
      // Micro refusé par le navigateur : état clair, l'écrit reste possible.
      setState('denied');
      return;
    }
    const rec = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    const startedAt = Date.now();
    rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    rec.onstop = async () => {
      const durationMs = Math.min(Date.now() - startedAt, MAX_RECORDING_MS);
      release();
      setState('transcribing');
      try {
        const out = await agentService.transcribe(new Blob(chunks, { type: mime }), durationMs);
        callback.current(out.text, { durationMs: out.durationMs || durationMs, mime, sttStatus: out.sttStatus, sttProvider: out.provider, ...(out.lang ? { lang: out.lang } : {}) });
        setState('idle');
      } catch (e) {
        setError(e instanceof ApiError ? e.message : 'La dictée n’a pas abouti. Tu peux écrire ton message.');
        setState('error');
      }
    };
    recorder.current = rec;
    rec.start();
    setState('recording');
    stopTimer.current = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, MAX_RECORDING_MS);
  }, []);

  const stop = useCallback(() => { if (recorder.current?.state === 'recording') recorder.current.stop(); }, []);

  return { state, error, start, stop };
}
