import React from 'react';
import { getStructuredPostMeta } from '@/src/lib/postTypeMeta';
import { cn } from '@/src/lib/utils';

interface PostTypeBadgeProps {
  type?: string;
  className?: string;
}

/** Badge de type structuré (Discussion, Question, Poll…). Rien pour les types historiques. */
export const PostTypeBadge: React.FC<PostTypeBadgeProps> = ({ type, className }) => {
  const meta = getStructuredPostMeta(type);
  if (!meta) return null;

  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider',
        meta.badgeClass,
        className,
      )}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden />
      {meta.label}
    </span>
  );
};
