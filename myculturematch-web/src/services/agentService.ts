/** #346 — Conversations de l'agent, persistées côté serveur (le navigateur n'en garde qu'un cache). */
import { api } from './api';

export type AgentConversationSummary = { id: string; surface: string; status: string; title: string | null; createdAt: string; updatedAt: string };
export type AgentMessageDto = { id: string; role: 'user' | 'assistant' | 'notice'; content: string; channel: string; clientMessageId: string | null; createdAt: string };

export const agentService = {
  async listConversations(surface = 'love'): Promise<AgentConversationSummary[]> {
    const out = await api.get<{ conversations: AgentConversationSummary[] }>(`/api/agent/conversations?surface=${encodeURIComponent(surface)}`);
    return out?.conversations ?? [];
  },
  async getMessages(conversationId: string): Promise<AgentMessageDto[]> {
    const out = await api.get<{ messages: AgentMessageDto[] }>(`/api/agent/conversations/${encodeURIComponent(conversationId)}/messages`);
    return out?.messages ?? [];
  },
  async deleteConversation(conversationId: string): Promise<void> {
    await api.delete(`/api/agent/conversations/${encodeURIComponent(conversationId)}`);
  },
};
