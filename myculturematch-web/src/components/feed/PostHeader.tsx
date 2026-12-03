import React, { useState, useRef, useEffect } from 'react';
import { MoreHorizontal, Bookmark, Share2, BellOff, AlertTriangle, Check, Pencil, Trash2 } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { Button } from '@/src/components/ui/button';
import { PostAuthor } from '@/src/types/post';
import { useAppStore } from '@/src/stores/useAppStore';
import { navigate } from '@/src/lib/router';
import { useUIStore } from '@/src/stores/useUIStore';
import { ShareModal } from './ShareModal';
import { motion, AnimatePresence } from 'framer-motion';

interface PostHeaderProps {
  author: PostAuthor;
  date: string;
  tribe?: { id: string; name: string; avatar?: string | null };
  /** Flux général : met la communauté en avant, masque l'auteur. */
  communityOnly?: boolean;
  /** Auteur : ouvre l'édition du post depuis le menu. */
  onEdit?: () => void;
  /** Modérateur autorisé : action Supprimer ce post dans le menu. */
  canDelete?: boolean;
  onDelete?: () => void;
}

function formatDate(value: string): string {
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return value;
  const minutes = Math.floor((Date.now() - then) / 60000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export const PostHeader = ({ author, date, tribe, communityOnly = false, onEdit, canDelete, onDelete }: PostHeaderProps) => {
  const { setSelectedProfileUserId, setSelectedTribeId, currentUser, joinTribe, isAuthenticated } = useAppStore();
  const { setActiveTab, openAuthModal } = useUIStore();
  const isMember = tribe ? currentUser.tribes.includes(tribe.name) : false;
  const canEdit = Boolean(onEdit && currentUser?.id === author.id);

  const handleJoin = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    if (tribe) {
      joinTribe(tribe.name);
    }
  };

  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareCommunityOpen, setShareCommunityOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [muted, setMuted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const handleClick = () => {
    setSelectedProfileUserId(author.id);
    setActiveTab('Profil');
  };

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const handleCopyLink = () => {
    setCopied(true);
    navigator.clipboard.writeText(window.location.href);
    setTimeout(() => {
      setCopied(false);
      setIsOpen(false);
    }, 1200);
  };

  const handleSavePost = () => {
    setSaved(!saved);
    setTimeout(() => {
      setIsOpen(false);
    }, 800);
  };

  const handleMute = () => {
    setMuted(!muted);
    setTimeout(() => {
      setIsOpen(false);
    }, 800);
  };

  const openCommunity = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!tribe) return;
    setSelectedTribeId(tribe.id);
    navigate('Tribu', tribe.id);
  };

  // Sans communauté, il n'y a rien à mettre en avant : on affiche l'auteur (u/pseudo).
  if (communityOnly && tribe) {
    const communityName = tribe.name;
    return (
      <div className="flex items-start justify-between mb-4 relative">
        <button type="button" onClick={openCommunity} className="flex items-center gap-3 text-left cursor-pointer group">
          <ProfileAvatar src={tribe.avatar} alt={communityName} size="sm" glow="brand" shape="cloud" />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5 text-sm font-black text-app-black dark:text-zinc-100">
              <span className="truncate">v/{communityName}</span>
              <span className="whitespace-nowrap text-[11px] font-semibold text-app-gray">• {formatDate(date)}</span>
            </span>
            <span className="block truncate text-[11px] font-semibold text-app-gray">u/{author.username || author.name}</span>
          </span>
        </button>
        <div className="flex items-center gap-3 text-xs text-zinc-500 relative" ref={menuRef}>
          <Button variant="ghost" size="sm" aria-label="Options du post" onClick={() => (isAuthenticated ? setIsOpen(!isOpen) : openAuthModal())} className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-full cursor-pointer text-app-gray hover:text-app-black dark:hover:text-zinc-200">
            <MoreHorizontal className="w-5 h-5" />
          </Button>
          {isOpen && (
            <motion.div initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={{ duration: 0.15 }} className="absolute right-0 top-10 z-55 w-52 overflow-hidden rounded-2xl border border-app-border bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950">
              {canEdit && (
                <button onClick={() => { setIsOpen(false); onEdit?.(); }} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-app-black hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"><Pencil className="h-4 w-4 text-app-gray" /> Edit post</button>
              )}
              <button onClick={handleSavePost} className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-app-black hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"><span className="flex items-center gap-2"><Bookmark className={`h-4 w-4 ${saved ? 'fill-amber-500 text-amber-500' : 'text-app-gray'}`} />{saved ? 'Post Saved!' : 'Save this Post'}</span>{saved && <Check className="h-3.5 w-3.5 text-amber-500" />}</button>
              <button type="button" onClick={() => { setIsOpen(false); setShareCommunityOpen(true); }} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-app-black hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"><Share2 className="h-4 w-4 text-app-gray" />Partager la communauté</button>
              <button onClick={handleCopyLink} className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-app-black hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-900 cursor-pointer"><span className="flex items-center gap-2"><Share2 className="h-4 w-4 text-app-gray" />{copied ? 'Copied Link!' : 'Copy Link'}</span>{copied && <Check className="h-3.5 w-3.5 text-zinc-500" />}</button>
              <div className="my-1 border-t border-app-border/60 dark:border-zinc-800/60" />
              {canDelete && (
                <button onClick={() => { setIsOpen(false); onDelete?.(); }} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-[#e77259] hover:bg-[#e77259]/10 cursor-pointer"><Trash2 className="h-4 w-4" /> Supprimer ce post</button>
              )}
              <button onClick={() => { alert('Thank you for making this community safe. The cultural guardians team will review this post.'); setIsOpen(false); }} className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold text-[#e77259] hover:bg-[#e77259]/10 cursor-pointer"><AlertTriangle className="h-4 w-4" />Report Content</button>
            </motion.div>
          )}
        </div>
      <ShareModal
        open={shareCommunityOpen}
        shareUrl={`${window.location.origin}/community/${tribe?.id ?? ''}`}
        shareText={communityName}
        onClose={() => setShareCommunityOpen(false)}
      />
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between mb-4 relative">
      <div className="flex items-center gap-3">
        <ProfileAvatar
          src={author.avatar}
          alt={author.name}
          size="md"
          glow="none"
          onClick={handleClick}
        />
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 onClick={handleClick} className="font-bold text-sm cursor-pointer text-app-black dark:text-zinc-300">
              {author.username || author.name}
            </h3>
            <span className="whitespace-nowrap text-[11px] font-semibold text-app-gray">• {formatDate(date)}</span>
          </div>
          <p className="text-xs text-app-gray">{author.location}</p>
        </div>
      </div>
      <div className="flex items-center gap-3 text-xs text-zinc-500 relative" ref={menuRef}>
        {tribe && (
          <span className="font-extrabold text-[10px] uppercase text-zinc-500 tracking-wide truncate max-w-[140px]">
            v/{tribe.name}
          </span>
        )}
        {tribe && isAuthenticated && (
          <button
            type="button"
            onClick={handleJoin}
            className={`px-3 py-1 rounded-full text-[10px] font-black border transition-[transform,background-color,color] duration-150 active:scale-[0.97] cursor-pointer ${
              isMember
                ? 'bg-zinc-50 dark:bg-zinc-800/40 text-zinc-500 dark:text-zinc-400 border-zinc-200/70 dark:border-zinc-700/60 hover:bg-zinc-100 dark:hover:bg-zinc-800/70'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-200/80 dark:hover:bg-zinc-700'
            }`}
          >
            {isMember ? 'Joined' : 'Join'}
          </button>
        )}
        {/* Toggle standard menu */}
        <Button 
          variant="ghost" 
          size="sm" 
          aria-label="Options du post"
          onClick={() => (isAuthenticated ? setIsOpen(!isOpen) : openAuthModal())}
          className="p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-900 rounded-full cursor-pointer text-app-gray hover:text-app-black dark:hover:text-zinc-200"
        >
          <MoreHorizontal className="w-5 h-5" />
        </Button>

        {/* Dynamic Options popup dropdown */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-10 w-52 bg-white dark:bg-zinc-950 border border-app-border dark:border-zinc-800 rounded-2xl shadow-xl overflow-hidden z-55 p-1.5"
            >
              {canEdit && (
                <button
                  onClick={() => { setIsOpen(false); onEdit?.(); }}
                  className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4 text-app-gray" />
                  Edit post
                </button>
              )}

              <button
                onClick={handleSavePost}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Bookmark className={`w-4 h-4 ${saved ? 'text-amber-500 fill-amber-500' : 'text-app-gray'}`} />
                  {saved ? 'Post Saved!' : 'Save this Post'}
                </span>
                {saved && <Check className="w-3.5 h-3.5 text-amber-500" />}
              </button>

              <button
                onClick={handleCopyLink}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-app-gray" />
                  {copied ? 'Copied Link!' : 'Copy Link'}
                </span>
                {copied && <Check className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />}
              </button>

              <button
                onClick={handleMute}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-app-black dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-900 flex items-center justify-between cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2">
                  <BellOff className={`w-4 h-4 ${muted ? 'text-zinc-500 dark:text-zinc-400' : 'text-app-gray'}`} />
                  {muted ? 'Muted Author' : 'Mute Notifications'}
                </span>
                {muted && <Check className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />}
              </button>

              <div className="border-t border-app-border/60 dark:border-zinc-800/60 my-1" />

                {canDelete && (
                  <button type="button" onClick={() => { setIsOpen(false); onDelete?.(); }} className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#e77259] hover:bg-[#e77259]/10 flex items-center gap-2 cursor-pointer transition-colors"><Trash2 className="h-4 w-4" /><span>Supprimer ce post</span></button>
                )}
              <button
                onClick={() => {
                  alert('Thank you for making this community safe. The cultural guardians team will review this post.');
                  setIsOpen(false);
                }}
                className="w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#e77259] hover:bg-[#e77259]/10 dark:hover:bg-[#e77259]/20 flex items-center gap-2 cursor-pointer transition-colors"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Report Content</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
