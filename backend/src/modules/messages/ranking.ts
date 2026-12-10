import { decay, logcap } from '../recommendation/community/normalize';

export interface RankableConversation {
  id: string; unreadCount: number; lastMessageAt: string; isGroup: boolean; online: boolean;
}

/** S = .40·unread + .35·récence + .15·relation + .10·sécurité (ADR-009), borné [0,1]. */
export function conversationScore(c: RankableConversation, now = new Date()): number {
  const hours = Math.max(0, (now.getTime() - new Date(c.lastMessageAt).getTime()) / 3_600_000);
  const relation = c.isGroup ? 0.5 : c.online ? 1 : 0.6;
  return Math.min(1, 0.4 * logcap(c.unreadCount, 10) + 0.35 * decay(hours, 72) + 0.15 * relation + 0.1);
}

/** Tri déterministe : S↓, lastMessageAt↓, id↑. */
export function rankConversations<T extends RankableConversation>(rows: readonly T[], now = new Date()): T[] {
  return [...rows].sort((a, b) => conversationScore(b, now) - conversationScore(a, now) ||
    b.lastMessageAt.localeCompare(a.lastMessageAt) || a.id.localeCompare(b.id));
}
