import React from 'react';
import { getStructuredPostMeta } from '@/src/lib/postTypeMeta';
import { cn } from '@/src/lib/utils';
import { PostTypeBadge } from './PostTypeBadge';
import { PollDisplay } from './PollDisplay';
import { LinkPreview } from './LinkPreview';

interface PostTypeContentProps {
  type?: string;
  postId?: string;
  title?: string;
  body?: string;
  linkUrl?: string;
  pollQuestion?: string;
  pollOptions?: string[];
  pollClosesAt?: string;
  /** Ouvre le détail du post (titre cliquable). */
  onOpen?: () => void;
  /** Rendu plus compact (cartes de tribu). */
  compact?: boolean;
  className?: string;
}

const joinClass = 'text-app-black dark:text-zinc-200 whitespace-pre-wrap break-words';
const bodyClass = 'text-sm font-semibold leading-relaxed';

/**
 * Rendu dédié aux types structurés Community V2. Chaque type a une surface,
 * une hiérarchie et un ton différents, tout en restant lisible en carte compacte.
 */
export const PostTypeContent: React.FC<PostTypeContentProps> = ({
  type,
  postId,
  title,
  body,
  linkUrl,
  pollQuestion,
  pollOptions,
  pollClosesAt,
  onOpen,
  compact = false,
  className,
}) => {
  const meta = getStructuredPostMeta(type);
  if (!meta) return null;

  const titleText = title?.trim();
  const bodyText = body?.trim();

  const titleNode = titleText ? (
    <h3
      className={cn(
        'font-black leading-snug text-app-black dark:text-zinc-100',
        compact ? 'text-sm sm:text-base' : 'text-base',
      )}
    >
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          className="text-left hover:underline cursor-pointer bg-transparent border-none p-0"
        >
          {titleText}
        </button>
      ) : (
        titleText
      )}
    </h3>
  ) : null;

  if (type === 'poll') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        <PollDisplay
          postId={postId}
          question={pollQuestion?.trim() || titleText || 'Poll'}
          options={pollOptions}
          closesAt={pollClosesAt}
          compact={compact}
        />
        {bodyText && (
          <p className={cn('mt-3', bodyClass, joinClass)}>{bodyText}</p>
        )}
      </div>
    );
  }

  const linkNode = linkUrl ? (
    <LinkPreview
      url={linkUrl}
      compact={compact}
      className={compact ? 'mt-2.5' : 'mt-3'}
    />
  ) : null;

  // Annonce : bandeau officiel, immédiatement identifiable.
  if (type === 'announcement') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        <div className={cn('rounded-2xl border border-app-border dark:border-zinc-800 px-4 py-3.5', meta.surfaceClass)}>
          {titleNode}
          {bodyText && <p className={cn('mt-1.5', bodyClass, joinClass)}>{bodyText}</p>}
          {linkNode}
        </div>
      </div>
    );
  }

  // Story : mise en page éditoriale, plus aérée.
  if (type === 'story') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        <div className={cn('rounded-2xl px-4 py-3.5', meta.surfaceClass)}>
          {titleNode}
          {bodyText && (
            <p className={cn('mt-2 font-serif text-[15px] leading-7', joinClass)}>{bodyText}</p>
          )}
          {linkNode}
        </div>
      </div>
    );
  }

  // Recommandation : surface chaleureuse + lien éventuel.
  if (type === 'recommendation') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        <div className={cn('rounded-2xl border border-app-border dark:border-zinc-800 px-4 py-3.5', meta.surfaceClass)}>
          {titleNode}
          {bodyText && <p className={cn('mt-1.5', bodyClass, joinClass)}>{bodyText}</p>}
          {linkNode}
        </div>
      </div>
    );
  }

  // Ressource : le lien est l'élément principal.
  if (type === 'resource') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        {linkNode ?? (
          <div className={cn('rounded-2xl px-4 py-3', meta.surfaceClass)}>
            {titleNode}
          </div>
        )}
        {bodyText && <p className={cn('mt-2.5', bodyClass, joinClass)}>{bodyText}</p>}
      </div>
    );
  }

  // Question : titre proéminent + invitation à répondre.
  if (type === 'question') {
    return (
      <div className={cn('mt-1', className)}>
        <PostTypeBadge type={type} className="mb-2.5" />
        <div className={cn('rounded-2xl px-4 py-3.5', meta.surfaceClass)}>
          {titleNode}
          {bodyText && <p className={cn('mt-1.5', bodyClass, joinClass)}>{bodyText}</p>}
          {linkNode}
        </div>
        <p className="mt-2 text-[11px] font-bold text-violet-700/80 dark:text-violet-300/80">
          Answer in the comments
        </p>
      </div>
    );
  }

  // Discussion (défaut structuré) : conversation simple et lisible.
  return (
    <div className={cn('mt-1', className)}>
      <PostTypeBadge type={type} className="mb-2.5" />
      {titleNode}
      {bodyText && <p className={cn('mt-1.5', bodyClass, joinClass)}>{bodyText}</p>}
      {linkNode}
      <p className="mt-2 text-[11px] font-bold text-sky-700/80 dark:text-sky-300/80">
        Join the discussion
      </p>
    </div>
  );
};
