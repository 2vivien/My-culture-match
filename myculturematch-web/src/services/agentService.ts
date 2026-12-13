/** #346 — Conversations de l'agent, persistées côté serveur (le navigateur n'en garde qu'un cache). */
import { api } from './api';

export type AgentConversationSummary = { id: string; surface: string; status: string; title: string | null; createdAt: string; updatedAt: string };
export type AgentMessageDto = { id: string; role: 'user' | 'assistant' | 'notice'; content: string; channel: string; clientMessageId: string | null; createdAt: string };

/** #349-b — Valeur proposée par l'agent pour un champ d'onboarding ; jamais enregistrée sans validation. */
export type AgentProposal = { signalId: string; field: 'gender' | 'intention' | 'languages' | 'rootsCountry'; value: unknown; provenance: string; confidence: number };
export type OnboardingTurnResponse = { conversationId: string; reply: string; proposals: AgentProposal[]; missing: string[] };

export type TranscriptionResponse = { text: string; lang: string | null; durationMs: number; sttStatus: 'ok' | 'partial' | 'failed'; provider: string };

export const agentService = {
  async onboardingTurn(input: { conversationId?: string; clientMessageId: string; message: string }): Promise<OnboardingTurnResponse> {
    return api.post<OnboardingTurnResponse>('/api/agent/onboarding/turns', input);
  },
  async pendingProposals(surface = 'onboarding'): Promise<AgentProposal[]> {
    const out = await api.get<{ proposals: AgentProposal[] }>(`/api/agent/signals?surface=${encodeURIComponent(surface)}`);
    return out?.proposals ?? [];
  },
  /** #349-c — Dictée : l'audio part en multipart, seul le texte revient (à relire avant envoi). */
  async transcribe(audio: Blob, durationMs: number, lang = 'fr'): Promise<TranscriptionResponse> {
    const form = new FormData();
    form.append('audio', audio, audio.type.includes('ogg') ? 'dictee.ogg' : 'dictee.webm');
    form.append('durationMs', String(Math.round(durationMs)));
    form.append('lang', lang);
    return api.postForm<TranscriptionResponse>('/api/agent/transcriptions', form);
  },
  async rejectProposal(signalId: string): Promise<void> {
    await api.post(`/api/agent/signals/${encodeURIComponent(signalId)}/reject`, {});
  },
  async listConversations(surface = 'love'): Promise<AgentConversationSummary[]> {
    const out = await api.get<{ conversations: AgentConversationSummary[] }>(`/api/agent/conversations?surface=${encodeURIComponent(surface)}`);
    return out?.conversations ?? [];
  },
  /** Du plus ancien au plus récent ; `before` (date ISO) remonte vers le passé, page de `limit` messages. */
  async getMessages(conversationId: string, page: { before?: string; limit?: number } = {}): Promise<AgentMessageDto[]> {
    const qs = new URLSearchParams();
    if (page.before) qs.set('before', page.before);
    if (page.limit) qs.set('limit', String(page.limit));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const out = await api.get<{ messages: AgentMessageDto[] }>(`/api/agent/conversations/${encodeURIComponent(conversationId)}/messages${suffix}`);
    return out?.messages ?? [];
  },
  async deleteConversation(conversationId: string): Promise<void> {
    await api.delete(`/api/agent/conversations/${encodeURIComponent(conversationId)}`);
  },
};
