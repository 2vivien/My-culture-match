import React from 'react';
import {
  BarChart3,
  BookOpen,
  FolderOpen,
  HelpCircle,
  Image as ImageIcon,
  Lightbulb,
  Link as LinkIcon,
  Megaphone,
  MessageSquare,
  Type,
} from 'lucide-react';
import type { ComposerPostType } from '@/src/types/createPost';

interface CreatePostTabsProps {
  activeTab: ComposerPostType;
  setActiveTab: (tab: ComposerPostType) => void;
}

const TABS: Array<{ value: ComposerPostType; label: string; icon: React.ElementType; hint: string }> = [
  { value: 'Text', label: 'Text', icon: Type, hint: 'Plain text publication' },
  { value: 'Images', label: 'Images & Video', icon: ImageIcon, hint: 'Share media' },
  { value: 'Link', label: 'Link', icon: LinkIcon, hint: 'Share a link' },
  { value: 'discussion', label: 'Discussion', icon: MessageSquare, hint: 'Start a conversation' },
  { value: 'question', label: 'Question', icon: HelpCircle, hint: 'Ask the community' },
  { value: 'story', label: 'Story', icon: BookOpen, hint: 'Share a cultural story' },
  { value: 'recommendation', label: 'Recommendation', icon: Lightbulb, hint: 'Recommend a discovery' },
  { value: 'resource', label: 'Resource', icon: FolderOpen, hint: 'Share a useful resource' },
  { value: 'announcement', label: 'Announcement', icon: Megaphone, hint: 'Inform the community' },
  { value: 'poll', label: 'Poll', icon: BarChart3, hint: 'Ask a multiple-choice question' },
];

export const CreatePostTabs: React.FC<CreatePostTabsProps> = ({
  activeTab,
  setActiveTab,
}) => {
  return (
    <div
      role="tablist"
      aria-label="Post type"
      className="flex flex-wrap items-center gap-x-5 border-b border-app-border dark:border-zinc-800 mb-6"
    >
      {TABS.map(({ value, label, icon: Icon, hint }) => {
        const active = activeTab === value;
        return (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={active}
            title={hint}
            onClick={() => setActiveTab(value)}
            className={`flex shrink-0 items-center gap-2 pb-3 border-b-2 font-black text-sm transition-colors cursor-pointer bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e77259]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-zinc-950 rounded-sm ${
              active
                ? 'border-[#3b5998] text-app-black dark:text-white'
                : 'border-transparent text-app-gray hover:text-app-black dark:hover:text-zinc-300'
            }`}
          >
            <Icon className="w-4 h-4" aria-hidden />
            {label}
          </button>
        );
      })}
    </div>
  );
};
