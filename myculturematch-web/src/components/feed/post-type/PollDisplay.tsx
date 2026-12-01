import React, { useId } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart3, Check, Clock3, Loader2 } from 'lucide-react';
import { postService } from '@/src/services/postService';
import type { PollOptionResult, PollResults } from '@/src/types/post';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { cn } from '@/src/lib/utils';

interface PollDisplayProps {
  /** Identifiant du post : active la lecture des résultats et le vote. */
  postId?: string;
  question: string;
  options?: string[];
  closesAt?: string;
  /** Rendu plus compact pour les cartes de tribu. */
  compact?: boolean;
  className?: string;
}

function formatCloseDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
}

/**
 * Sondage Community V2 : options, résultats agrégés et vote (un vote par
 * personne, remplaçable). Les champs hydratés servent de repli quand les
 * résultats ne sont pas encore disponibles.
 */
export const PollDisplay: React.FC<PollDisplayProps> = ({
  postId,
  question,
  options = [],
  closesAt,
  compact = false,
  className,
}) => {
  const headingId = useId();
  const groupName = useId();
  const queryClient = useQueryClient();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const openAuthModal = useUIStore((s) => s.openAuthModal);

  const { data, isLoading } = useQuery<PollResults>({
    queryKey: ['poll-results', postId],
    queryFn: () => postService.getPollResults(postId!),
    enabled: Boolean(postId) && isAuthenticated,
    retry: false,
    staleTime: 30_000,
  });

  const vote = useMutation<PollResults, Error, number>({
    mutationFn: (optionIndex) => postService.votePoll(postId!, optionIndex),
    onSuccess: (result) => {
      queryClient.setQueryData(['poll-results', postId], result);
    },
  });

  const resolvedQuestion = data?.question?.trim() || question;
  const resolvedOptions: PollOptionResult[] =
    data?.options && data.options.length > 0
      ? data.options
      : options.map((text, index) => ({ index, text, votes: 0, percentage: 0 }));
  const resolvedClosesAt = data?.closesAt ?? closesAt ?? null;
  const isClosed = data ? data.closed : Boolean(closesAt && new Date(closesAt).getTime() <= Date.now());
  const myVote = data?.myVote ?? null;
  const hasResults = Boolean(data);
  // Résultats masqués tant que l'utilisateur n'a pas voté (ou que le sondage n'est pas clos).
  const revealResults = hasResults && (myVote !== null || isClosed);
  const interactive = Boolean(postId) && !isClosed;
  const closeLabel = resolvedClosesAt ? formatCloseDate(resolvedClosesAt) : null;

  const handleVote = (optionIndex: number) => {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    if (!postId || isClosed || vote.isPending) return;
    vote.mutate(optionIndex);
  };

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'rounded-2xl border border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-950/20 overflow-hidden',
        compact ? 'p-3.5' : 'p-4',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          <BarChart3 className="w-3.5 h-3.5" aria-hidden />
          Poll
        </span>
        {closeLabel && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700/80 dark:text-indigo-300/80">
            <Clock3 className="w-3 h-3" aria-hidden />
            {isClosed ? 'Closed' : 'Closes'} {closeLabel}
          </span>
        )}
      </div>

      <h3
        id={headingId}
        className={cn(
          'font-black text-app-black dark:text-zinc-100 leading-snug break-words',
          compact ? 'text-sm' : 'text-base',
        )}
      >
        {resolvedQuestion}
      </h3>

      {resolvedOptions.length > 0 && (
        <div
          className={cn('mt-3 grid gap-1.5', resolvedOptions.length > 3 && 'sm:grid-cols-2')}
          role={interactive ? 'radiogroup' : 'list'}
          aria-labelledby={headingId}
        >
          {resolvedOptions.map((option) => {
            const selected = myVote === option.index;
            const content = (
              <>
                {revealResults && (
                  <span
                    aria-hidden
                    className={cn(
                      'absolute inset-y-0 left-0 rounded-xl transition-[width] duration-300',
                      selected ? 'bg-indigo-500/20' : 'bg-indigo-500/10',
                    )}
                    style={{ width: `${option.percentage}%` }}
                  />
                )}
                <span
                  aria-hidden
                  className={cn(
                    'relative w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center text-[10px] font-black',
                    selected
                      ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-400 dark:text-indigo-950'
                      : 'border-indigo-400/70 dark:border-indigo-500/60 text-indigo-700 dark:text-indigo-300',
                  )}
                >
                  {selected ? <Check className="w-3 h-3" /> : String.fromCharCode(65 + option.index)}
                </span>
                <span className="relative min-w-0 flex-1 text-xs font-bold text-app-black dark:text-zinc-200 break-words">
                  {option.text}
                </span>
                {revealResults && (
                  <span className="relative text-[11px] font-black tabular-nums text-indigo-700 dark:text-indigo-300">
                    {option.percentage}%
                  </span>
                )}
              </>
            );

            const rowClass = cn(
              'relative flex items-center gap-2.5 rounded-xl border px-3 py-2 overflow-hidden transition-colors',
              selected
                ? 'border-indigo-500/60 bg-white dark:bg-zinc-950/60'
                : 'border-indigo-500/20 bg-white/80 dark:bg-zinc-950/40',
            );

            if (!interactive) {
              return (
                <div key={`${option.index}-${option.text}`} className={rowClass} role="listitem">
                  {content}
                </div>
              );
            }

            return (
              <label
                key={`${option.index}-${option.text}`}
                className={cn(
                  rowClass,
                  'cursor-pointer hover:border-indigo-500/50 focus-within:ring-2 focus-within:ring-indigo-500/40',
                  vote.isPending && 'pointer-events-none opacity-70',
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={option.index}
                  checked={selected}
                  onChange={() => handleVote(option.index)}
                  disabled={vote.isPending}
                  className="sr-only"
                />
                {content}
              </label>
            );
          })}
        </div>
      )}

      {resolvedOptions.length === 0 && (
        <p className="mt-2 text-xs font-semibold text-indigo-700/70 dark:text-indigo-300/70">
          {isLoading ? 'Loading poll options…' : 'Poll options are unavailable.'}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold text-indigo-700/80 dark:text-indigo-300/80">
        <span aria-live="polite">
          {revealResults
            ? `${data?.totalVotes ?? 0} ${data?.totalVotes === 1 ? 'vote' : 'votes'}`
            : postId && !isAuthenticated
              ? 'Sign in to vote'
              : postId && isLoading
                ? 'Loading results…'
                : 'Results will appear after you vote'}
        </span>
        {vote.isPending && (
          <span className="inline-flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden />
            Saving vote…
          </span>
        )}
      </div>

      {vote.error && (
        <p role="alert" className="mt-1 text-[10px] font-bold text-red-500">
          {vote.error.message || 'Unable to save your vote.'}
        </p>
      )}
    </section>
  );
};
