import React, { Fragment } from 'react';
import { Award, Flame, TrendingUp } from 'lucide-react';
import { useTribu } from '@/src/hooks/useTribu';
import { postService } from '@/src/services/postService';
import { TribuHeader } from '../tribu/TribuHeader';
import { PostCard } from '../feed/PostCard';
import { mapTribuPostToPost } from '@/src/lib/postMapper';
import { TribuAbout } from '../tribu/TribuAbout';
import { TribuRules } from '../tribu/TribuRules';
import { TribuMods } from '../tribu/TribuMods';
import { TribuPrivateNotice } from '../tribu/TribuPrivateNotice';
import { TribuJoinRequests } from '../tribu/TribuJoinRequests';

/** Libellés français des tris (les valeurs internes restent celles du hook). */
const SORT_LABELS = { Best: 'Meilleurs', Hot: 'Tendance', New: 'Récents' } as const;

export const TribuDetailView: React.FC = () => {
  const {
    isMod,
    infoLoading,
    visibility,
    joinAction,
    runJoinAction,
    membershipPending,
    feedback,
    clearFeedback,
    contentLocked,
    postsLoading,
    postsFailed,
    refetchPosts,
    flairs,
    flairFilter,
    setFlairFilter,
    createFlair,
    creatingFlair,
    deleteFlair,
    deletingFlairId,
    setPostFlair,
    pinPost,
    joinRequests,
    joinRequestsLoading,
    joinRequestsError,
    refetchJoinRequests,
    resolveJoinRequest,
    resolvingUserId,
    notificationsOn,
    setNotificationsOn,
    sortType,
    setSortType,
    commentInputs,
    expandedRule,
    setExpandedRule,
    openMenuPostId,
    setOpenMenuPostId,
    copiedPostId,
    setCopiedPostId,
    savedPostIds,
    setSavedPostIds,
    mutedPostIds,
    setMutedPostIds,
    rules,
    moderators,
    tribeInfo,
    sortedPosts,
    nextCursor,
    loadMorePosts,
    loadingMore,
    handleFlagClick,
    handleCommentChange,
    submitComment,
  } = useTribu();

  const canDeletePosts = tribeInfo?.role === 'owner' || Boolean(tribeInfo?.canDeletePosts);

  // Évite d'afficher le contenu générique (« Communauté », 0 membres, etc.)
  // avant que la vraie tribu soit chargée.
  if (infoLoading && !tribeInfo) {
    return (
      <div className="flex-1 flex items-center justify-center bg-zinc-50/50 dark:bg-zinc-950/20 -mx-4 md:-mx-10">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-200 dark:border-zinc-700 border-t-[#e77259]" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-y-auto hide-scrollbar bg-zinc-50/50 dark:bg-zinc-950/20 -mx-4 md:-mx-10 px-4 md:px-10 pb-8">
      {/* Banner & controls */}
      <TribuHeader
        joinAction={joinAction}
        onJoinAction={runJoinAction}
        membershipPending={membershipPending}
        notificationsOn={notificationsOn}
        setNotificationsOn={setNotificationsOn}
        tribeInfo={tribeInfo}
      />

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-4 rounded-2xl border px-4 py-3 text-xs font-bold flex items-center justify-between gap-3 ${
            feedback.type === 'error'
              ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400'
              : 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900/50 text-green-700 dark:text-green-400'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={clearFeedback} aria-label="Fermer le message" className="cursor-pointer text-current opacity-70 hover:opacity-100">
            ×
          </button>
        </div>
      )}

      {/* Main Grid layout: Left Feed & Right Sidebar Info */}
      <div className="flex flex-col lg:flex-row gap-6 mt-6 items-start">
        {/* Left Column Feed */}
        <div className="flex-1 w-full flex flex-col gap-6">
          {contentLocked ? (
            <TribuPrivateNotice
              joinAction={joinAction}
              onJoinAction={runJoinAction}
              membershipPending={membershipPending}
            />
          ) : (
          <>
          {/* Tri : Meilleurs / Tendance / Récents / Controversés */}
          <div role="group" aria-label="Trier les publications" className="bg-white dark:bg-zinc-900/60 p-2.5 border border-app-border dark:border-zinc-800 rounded-[16px] flex items-center gap-1.5 shadow-xs w-fit">
            {(['Best', 'Hot', 'New'] as const).map((type) => {
              const isActive = sortType === type;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSortType(type)}
                  className={`px-4.5 py-1.5 rounded-full text-xs font-black cursor-pointer tracking-wider flex items-center gap-1.5 transition-colors ${
                    isActive
                      ? 'bg-zinc-100 dark:bg-zinc-800 text-app-black dark:text-white'
                      : 'text-app-gray hover:text-app-black dark:hover:text-zinc-200'
                  }`}
                >
                  {type === 'Best' && <Award className="w-3.5 h-3.5 text-app-gray fill-current" />}
                  {type === 'Hot' && <Flame className="w-3.5 h-3.5 text-app-gray fill-current" />}
                  {type === 'New' && <TrendingUp className="w-3.5 h-3.5 text-app-gray" />}
                  {SORT_LABELS[type]}
                </button>
              );
            })}
          </div>

          {/* Posts Feed */}
          <div className="flex flex-col gap-5" aria-busy={postsLoading}>
            {postsLoading && (
              <div role="status" className="flex flex-col gap-3" aria-label="Chargement des publications">
                {[0, 1].map((i) => (
                  <div key={i} className="h-32 rounded-[20px] bg-zinc-100 dark:bg-zinc-900/60 animate-pulse" />
                ))}
              </div>
            )}

            {postsFailed && (
              <div role="alert" className="bg-white dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[20px] p-6 text-center flex flex-col items-center gap-3">
                <p className="text-xs font-bold text-red-600 dark:text-red-400">Impossible de charger les publications.</p>
                <button
                  type="button"
                  onClick={() => refetchPosts()}
                  className="px-4 py-2 rounded-full bg-[#e77259] hover:bg-[#cf6349] text-white text-xs font-black cursor-pointer"
                >
                  Réessayer
                </button>
              </div>
            )}

            {!postsLoading && !postsFailed && sortedPosts.length === 0 && (
              <div className="bg-white dark:bg-zinc-900/60 border border-dashed border-app-border dark:border-zinc-700 rounded-[20px] p-8 text-center text-xs font-semibold text-app-gray dark:text-zinc-400">
                {flairFilter
                  ? 'Aucune publication avec ce flair.'
                  : 'Aucune publication pour l’instant dans cette communauté.'}
              </div>
            )}

            {nextCursor && (
              <div className="mt-4 flex justify-center">
                <button type="button" onClick={() => void loadMorePosts()} disabled={loadingMore} className="px-5 py-2.5 rounded-full border border-app-border text-xs font-black cursor-pointer disabled:opacity-50">
                  {loadingMore ? 'Chargement…' : 'Voir plus de publications'}
                </button>
              </div>
            )}

            {sortedPosts.map((post) => (
              <Fragment key={post.id}>
                <PostCard
                  post={mapTribuPostToPost(post, tribeInfo ? { id: tribeInfo.id, name: tribeInfo.name, avatar: tribeInfo.avatar } : undefined)}
                  communityOnly
                  canDelete={canDeletePosts}
                  onDelete={() => { void postService.deletePost(post.id).then(() => refetchPosts()); }}
                />
              </Fragment>
            ))}
          </div>
          </>
          )}
        </div>

        {/* Right Sidebar Column */}
        <div className="w-full lg:w-80 shrink-0 flex flex-col gap-5">
          {isMod && visibility === 'private' && (
            <TribuJoinRequests
              requests={joinRequests}
              loading={joinRequestsLoading}
              error={joinRequestsError}
              onRetry={() => refetchJoinRequests()}
              onResolve={resolveJoinRequest}
              resolvingUserId={resolvingUserId}
            />
          )}

          {/* Une seule carte douce pour les infos de la communauté */}
          <div className="rounded-[20px] border border-app-border bg-zinc-50 dark:bg-zinc-900/50 p-5 space-y-5">
          <TribuAbout tribeInfo={tribeInfo} postsCount={tribeInfo?.postsCount ?? sortedPosts.length} weeklyVisitors={tribeInfo?.visitorsCount ?? 0} bare />

          {tribeInfo && Object.entries(tribeInfo.socialLinks ?? {}).some(([, v]) => v) && (
            <section>
              <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-app-gray dark:text-zinc-400">Social links</h3>
              <div className="flex flex-wrap gap-2">
                {Object.entries(tribeInfo.socialLinks ?? {}).filter(([, v]) => v).map(([key, value]) => (
                  <a key={key} href={value} target="_blank" rel="noreferrer" className="rounded-full bg-white dark:bg-zinc-800 px-3 py-1.5 text-xs font-bold text-app-black dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700">
                    {key}
                  </a>
                ))}
              </div>
            </section>
          )}

          <TribuRules
            rules={rules}
            tribeName={tribeInfo?.name}
            expandedRule={expandedRule}
            setExpandedRule={setExpandedRule}
            bare
          />

          <TribuMods moderators={moderators} bare />
          </div>
        </div>
      </div>
    </div>
  );
};
