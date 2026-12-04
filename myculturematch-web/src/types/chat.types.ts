import type { ProfileAvatarProps } from '@/src/components/ui/ProfileAvatar';
export interface Conversation {
  id: string;
  /** Identifiant du participant (différent de `id` qui est l'id de conversation). */
  participantId?: string;
  name: string;
  username?: string;
  avatar: string;
  culture: string;
  lang: string;
  online: boolean;
  lastSeen?: string;
  lastMsg: string;
  timeAgo: string;
  unreadCount: number;
  glow: NonNullable<ProfileAvatarProps['glow']>;
  level: number;
  bio: string;
  country: string;
  posts: string[];
  tribes: string[];
  sharedMedia: string[];
}

export interface ChatReaction { userId: string; reaction: string; }
export interface ChatReplyPreview { id: string; text: string | null; senderId: string; }

export interface ChatMessage {
  id: string;
  conversationId?: string;
  senderId: string;
  senderName: string;
  type?: string;
  text?: string;
  img?: string;
  audioDur?: string | number;
  file?: { name: string; size: string | number };
  sticker?: string;
  time: string;
  createdAt?: string;
  isRead?: boolean;
  editedAt?: string | null;
  deleted?: boolean;
  replyToId?: string | null;
  reply?: ChatReplyPreview | null;
  reactions?: ChatReaction[];
  pinned?: boolean;
}
