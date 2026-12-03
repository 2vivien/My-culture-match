import React from 'react';
import { Conversation } from '@/src/types/chat.types';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { cn } from '@/src/lib/utils';

interface ListItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

export const ConversationListItem: React.FC<ListItemProps> = ({
  conversation,
  isActive,
  onClick,
}) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'w-full text-left p-3 rounded-2xl flex items-center gap-3 transition-all relative border border-transparent cursor-pointer group',
        isActive
          ? 'bg-white dark:bg-zinc-900 border-app-border dark:border-zinc-800 shadow-sm'
          : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40 text-app-gray hover:text-app-black dark:text-zinc-400 dark:hover:text-white'
      )}
    >
      <div className="relative shrink-0">
        <ProfileAvatar
          src={conversation.avatar}
          alt={conversation.name}
          size="md"
          glow={conversation.glow as any}
        />
        {conversation.online && (
          <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-950 z-10" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-0.5">
          <span className="font-black text-base truncate text-app-black dark:text-zinc-100 group-hover:text-[#e77259] transition-colors">
            {conversation.name}
          </span>
          <span className="text-xs font-bold text-app-gray dark:text-zinc-400 shrink-0 ml-2">
            {conversation.timeAgo}
          </span>
        </div>
        <p className="text-sm font-semibold text-app-gray dark:text-zinc-400 truncate leading-snug mt-0.5">
          {conversation.lastMsg}
        </p>
      </div>


    </button>
  );
};
