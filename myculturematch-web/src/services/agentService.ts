/** #346 — Conversations de l'agent, persistées côté serveur (le navigateur n'en garde qu'un cache). */
import { api } from './api';

export type AgentConversationSummary = { id: string; surface: string; status: string; title: string | null; createdAt: string; updatedAt: string };
export type AgentMessageDto = { id: string; role: 'user' | 'assistant' | 'notice'; content: string; channel: string; clientMessageId: string | null; createdAt: string };

export const agentService = {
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
