import React from 'react';
import { cn } from '@/src/lib/utils';
import type { TribeTopic } from '@/src/types/createTribe';

interface CreateTribeTopicsStepProps {
  topics: TribeTopic[];
  selectedTopics: string[];
  onToggleTopic: (name: string) => void;
}

export const CreateTribeTopicsStep: React.FC<CreateTribeTopicsStepProps> = ({
  topics,
  selectedTopics,
  onToggleTopic,
}) => {
  return (
    <div className="flex flex-col gap-4 animate-fade-in" role="radiogroup" aria-label="Thématique de la communauté">
      <div className="flex flex-wrap gap-2.5 max-h-[45vh] overflow-y-auto pr-1 hide-scrollbar">
        {topics.map((topic) => {
          const isSelected = selectedTopics.includes(topic.name);
          return (
            <button
              key={topic.name}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => onToggleTopic(topic.name)}
              className={cn(
                "flex items-center gap-2 px-4 py-2.5 rounded-full border border-zinc-400 dark:border-zinc-600 bg-zinc-100 dark:bg-zinc-800 text-[13px] font-bold transition-all text-left cursor-pointer",
                isSelected
                  ? "bg-zinc-600 dark:bg-zinc-400 border-zinc-700 dark:border-zinc-300 text-white dark:text-zinc-900"
                  : "text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-700"
              )}
            >
              <span className="text-base shrink-0">{topic.icon}</span>
              <span className="truncate">{topic.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
