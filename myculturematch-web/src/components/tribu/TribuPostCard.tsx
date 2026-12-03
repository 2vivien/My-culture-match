import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FlagTriangleLeft, MoreHorizontal, Bookmark, Share2, BellOff, AlertTriangle, Check, MessageCircle, Pin, Pencil, Trash2 } from 'lucide-react';
import type { PostItem } from '@/src/types/tribu';
import type { Flair } from '@/src/lib/tribeAccess';
import { isStructuredPost } from '@/src/lib/postTypeMeta';
import { useAppStore } from '@/src/stores/useAppStore';
import { PostTypeContent } from '../feed/post-type/PostTypeContent';
import { EditPostModal } from '../feed/EditPostModal';
import { FlairBadge } from './FlairBadge';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';

interface TribuPostCardProps {
  post: PostItem;
  /** Flairs de la tribu + callback : fournis seulement aux modérateurs (changer le flair d'un post). */
  flairs?: Flair[];
  onSetFlair?: (flairId: string | null) => void;
  /** Modérateur : affiche l'action Épingler pour les annonces. */
  canModerate?: boolean;
  onTogglePin?: () => void;
  tribeName?: string;
  commentInput: string;
  isMenuOpen: boolean;
  isSaved: boolean;
  isMuted: boolean;
  isCopied: boolean;
  onFlagClick: () => void;
  onMenuToggle: (e: React.MouseEvent) => void;
  onSaveToggle: () => void;
  onMuteToggle: () => void;
  onCopyLink: () => void;
  onReport: () => void;
  canDelete?: boolean;
  onDelete?: () => void;
  onCommentChange: (text: string) => void;
  onCommentSubmit: () => void;
}

export const TribuPostCard: React.FC<TribuPostCardProps> = ({
  post,
  flairs,
  onSetFlair,
  canModerate,
  onTogglePin,
  tribeName,
  commentInput,
  isMenuOpen,
  isSaved,
  isMuted,
  isCopied,
  onFlagClick,
  onMenuToggle,
  onSaveToggle,
  onMuteToggle,
  onCopyLink,
  onReport,
  canDelete,
  onDelete,
  onCommentChange,
  onCommentSubmit,
}) => {
  const currentUser = useAppStore((s) => s.currentUser);
  const [editing, setEditing] = useState(false);
  const canEdit = Boolean(post.authorId && currentUser?.id === post.authorId);

  return (
    <div className="bg-white dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[20px] p-5 shadow-xs flex flex-col hover:shadow-sm transition-shadow relative">
      <div className="flex items-center justify-between border-b border-app-border/40 dark:border-zinc-800 pb-3 mb-3.5">
        <div className="flex items-center gap-3">
          <button
            onClick={onFlagClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-black transition-colors cursor-pointer ${
              post.hasUpvoted
                ? 'bg-[#e77259]/10 border-[#e77259]/30 text-[#e77259] dark:bg-[#e77259]/10 dark:text-[#e77259] dark:border-[#e77259]/30'
                : 'bg-zinc-50 dark:bg-zinc-800 border-app-border dark:border-zinc-800 text-app-gray hover:text-app-black dark:hover:text-zinc-200'
            }`}
            title="Add match flag"
          >
            <FlagTriangleLeft className={`w-4 h-4 fill-current ${post.hasUpvoted ? 'text-[#e77259]' : 'text-app-gray'}`} />
            <span>{post.upvotes}</span>
          </button>

          <ProfileAvatar alt={post.author} size="sm" glow="brand" shape="cloud" />
          <div className="flex items-center gap-1.5 text-xs text-app-gray dark:text-zinc-400 font-medium">
            <span className="font-extrabold text-app-black dark:text-zinc-300">
              u/{post.author}
            </span>
            <span>•</span>
            <span>{post.timeAgo}</span>
          </div>
        </div>

        <div className="relative">
          <button
            onClick={onMenuToggle}
            className="text-app-gray hover:text-app-black dark:hover:text-white cursor-pointer p-1 rounded-full hover:bg-zinc-50 dark:hover:bg-zinc-800 flex items-center justify-center"
          >
            <MoreHorizontal className="w-4.5 h-4.5" />
          </button>
          <AnimatePresence>
            {isMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-7 w-52 bg-white dark:bg-zinc-950 border border-app-border dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-55 p-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {canEdit && (
                  <button
                    onClick={() => setEditing(true)}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Pencil className="w-4 h-4 text-app-gray" />
                    Edit post
                  </button>
                )}

                <button
                  onClick={onSaveToggle}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-app-gray" />
                    {isSaved ? 'Post Saved!' : 'Save this Post'}
                  </span>
                  {isSaved && <Check className="w-3.5 h-3.5 text-[#e77259]" />}
                </button>

                <button
                  onClick={onCopyLink}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-app-gray" />
                    {isCopied ? 'Copied Link!' : 'Copy Link'}
                  </span>
                  {isCopied && <Check className="w-3.5 h-3.5 text-[#e77259]" />}
                </button>

                <button
                  onClick={onMuteToggle}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <BellOff className={`w-4 h-4 ${isMuted ? 'text-[#e77259]' : 'text-app-gray'}`} />
                    {isMuted ? 'Muted Author' : 'Mute Notifications'}
                  </span>
                  {isMuted && <Check className="w-3.5 h-3.5 text-[#e77259]" />}
                </button>

                {onSetFlair && flairs && flairs.length > 0 && (
                  <label className="block px-3.5 py-2">
                    <span className="block text-[10px] font-black uppercase tracking-wider text-app-gray mb-1">Flair du post</span>
                    <select
                      value={post.flair?.id ?? ''}
                      onChange={(e) => onSetFlair(e.target.value || null)}
                      className="w-full text-xs font-bold rounded-lg border border-app-border dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-app-black dark:text-zinc-200 px-2 py-1.5 cursor-pointer"
                    >
                      <option value="">Aucun flair</option>
                      {flairs.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {canModerate && onTogglePin && post.type === 'announcement' && (
                  <button
                    onClick={onTogglePin}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2">
                      <Pin className={`w-4 h-4 ${post.pinned ? 'text-amber-500' : 'text-app-gray'}`} />
                      {post.pinned ? 'Unpin announcement' : 'Pin announcement'}
                    </span>
                    {post.pinned && <Check className="w-3.5 h-3.5 text-amber-500" />}
                  </button>
                )}

                <div className="border-t border-app-border/60 dark:border-zinc-800/60 my-1" />

                {canDelete && (
                  <button
                    onClick={() => onDelete?.()}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#e77259] hover:bg-[#e77259]/10 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                    Supprimer ce post
                  </button>
                )}

                <button
                  onClick={onReport}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#e77259] dark:text-[#e77259] hover:bg-[#e77259]/10 dark:hover:bg-[#e77259]/20 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <AlertTriangle className="w-4 h-4" />
                  <span>Report Content</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="min-w-0">
        {isStructuredPost(post.type) ? (
          <PostTypeContent
            type={post.type}
            postId={post.id}
            title={post.title}
            body={post.body}
            linkUrl={post.linkUrl}
            pollQuestion={post.pollQuestion}
            pollOptions={post.pollOptions}
            pollClosesAt={post.pollClosesAt}
            compact
          />
        ) : (
          <h3 className="font-black text-sm sm:text-base text-app-black dark:text-zinc-100 leading-snug">
            {post.title}
          </h3>
        )}
        <div className="flex items-center gap-1.5 flex-wrap mt-2.5">
          {post.pinned && (
            <span className="inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              Épinglé
            </span>
          )}
          {post.flair && <FlairBadge name={post.flair.name} color={post.flair.color} />}
          <span className={`inline-block text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${post.tagColor}`}>
            {post.tagText}
          </span>
        </div>

        {post.mediaUrl && (
          <div className="mt-4 rounded-xl overflow-hidden border border-app-border dark:border-zinc-800 max-h-96">
            <img
              src={post.mediaUrl}
              alt="Post Attachment"
              className="w-full object-cover"
            />
          </div>
        )}

        <div className="mt-4.5 pt-4 border-t border-app-border/40 dark:border-zinc-800 flex flex-col gap-3">
          <div className="flex items-center gap-1.5 text-[11px] text-app-gray dark:text-zinc-400 font-bold">
            <MessageCircle className="w-4 h-4 text-app-gray dark:text-zinc-400" />
            <span>{post.commentsCount} comments shared</span>
          </div>
          <div className="flex items-center gap-2.5">
            <input
              type="text"
              placeholder="Write a comment beat..."
              value={commentInput}
              onChange={(e) => onCommentChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onCommentSubmit();
              }}
              className="flex-1 px-4 py-2 text-xs rounded-xl border border-app-border dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-app-black dark:text-zinc-300 focus:outline-none focus:border-[#e77259] focus:ring-1 focus:ring-[#e77259]"
            />
            <button
              onClick={onCommentSubmit}
              className="p-2 bg-[#e77259] hover:bg-[#cf6349] text-white rounded-xl cursor-pointer transition-colors flex items-center justify-center shrink-0 w-8.5 h-8.5"
              title="Send comment"
            >
              <MessageCircle className="w-4.5 h-4.5 fill-current text-white" />
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <EditPostModal
          post={{
            id: post.id,
            type: post.type,
            title: post.title,
            text: post.body,
            linkUrl: post.linkUrl,
            tags: post.tags,
            pollQuestion: post.pollQuestion,
            pollOptions: post.pollOptions,
            pollClosesAt: post.pollClosesAt,
          }}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
};
