import React from 'react';
import { ExternalLink, Link2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface LinkPreviewProps {
  url: string;
  compact?: boolean;
  className?: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

function isSafeUrl(url: string): boolean {
  try {
    return SAFE_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

/** Carte de lien externe commune aux posts Link / resource / recommendation. */
export const LinkPreview: React.FC<LinkPreviewProps> = ({ url, compact = false, className }) => {
  const safe = isSafeUrl(url);
  const sharedClass = cn(
    'group flex items-center gap-3 rounded-2xl border border-app-border dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 transition-colors',
    compact ? 'p-2.5' : 'p-3',
    safe && 'hover:border-[#e77259]/40 hover:bg-[#e77259]/5',
    className,
  );

  const content = (
    <>
      <span className="w-9 h-9 shrink-0 rounded-xl bg-[#e77259]/10 text-[#e77259] flex items-center justify-center">
        <Link2 className="w-4 h-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-black text-app-black dark:text-zinc-100">
          {hostOf(url)}
        </span>
        <span className="block truncate text-[11px] font-medium text-app-gray dark:text-zinc-400">
          {url}
        </span>
      </span>
      {safe && (
        <ExternalLink
          className="w-4 h-4 shrink-0 text-app-gray group-hover:text-[#e77259] transition-colors"
          aria-hidden
        />
      )}
    </>
  );

  if (!safe) {
    return <div className={sharedClass}>{content}</div>;
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={sharedClass}
      onClick={(event) => event.stopPropagation()}
    >
      {content}
    </a>
  );
};
