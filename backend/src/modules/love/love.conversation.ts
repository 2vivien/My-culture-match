/** Dispatcher de conversation : le flag est lu AVANT toute consommation de quota (A5). */
import { env } from '../../config/env';
import { handleLoveConversationLegacy } from './love.conversation.legacy';
import type { LoveConversationResult } from './love.conversation.shared';

export { loveConversationSchema } from './love.conversation.shared';
export type { LoveConversationResult } from './love.conversation.shared';

export async function handleLoveConversation(userId: string, messages: string[]): Promise<LoveConversationResult> {
  if (env.LOVE_RANKER_V2 === 'off') return handleLoveConversationLegacy(userId, messages);
  const { handleLoveConversationV2 } = await import('./love.conversation.v2');
  return handleLoveConversationV2(userId, messages);
}
