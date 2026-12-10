import { describe, it, expect } from 'vitest';
import { conversationScore, rankConversations, type RankableConversation } from '../../../src/modules/messages/ranking';

const now = new Date('2026-01-01T12:00:00Z');
const c = (id: string, unreadCount: number, hoursAgo: number, online = true, isGroup = false): RankableConversation =>
  ({ id, unreadCount, lastMessageAt: new Date(now.getTime() - hoursAgo * 3_600_000).toISOString(), online, isGroup });

describe('messages — ranking borné', () => {
  it('score dans [0,1] et monotone en non-lus', () => {
    expect(conversationScore(c('a', 0, 1), now)).toBeGreaterThan(0);
    expect(conversationScore(c('a', 10, 1), now)).toBeGreaterThan(conversationScore(c('a', 0, 1), now));
    expect(conversationScore(c('a', 1e6, 1), now)).toBeLessThanOrEqual(1);
  });

  it('départage de façon déterministe', () => {
    const rows = [c('b', 1, 2), c('a', 1, 2), c('c', 5, 10)];
    expect(rankConversations(rows, now)).toEqual(rankConversations([...rows], now));
    expect(rankConversations(rows, now)[0]!.id).toBe('c');
    expect(rows[0]!.id).toBe('b');
  });
});
