import React, { useState } from 'react';
import { Plus, Bell, BellOff, MoreHorizontal, Lock, Loader2, Share2, Flag } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { Button } from '@/src/components/ui/button';
import type { TribeInfo } from '@/src/hooks/useTribu';
import type { JoinAction } from '@/src/lib/tribeAccess';
import { TribuReportModal } from './TribuReportModal';
import { TribuModeratorRequestModal } from './TribuModeratorRequestModal';
import { TribuLeaveModal } from './TribuLeaveModal';
import { ShareModal } from '@/src/components/feed/ShareModal';
import { tribuService } from '@/src/services/tribuService';
import { navigate } from '@/src/lib/router';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';

interface TribuHeaderProps {
  joinAction: JoinAction | null;
  onJoinAction: (kind: JoinAction['kind']) => void;
  membershipPending: boolean;
  notificationsOn: boolean;
  setNotificationsOn: (n: boolean) => void;
  tribeInfo?: TribeInfo | null;
}

export const TribuHeader: React.FC<TribuHeaderProps> = ({
  joinAction,
  onJoinAction,
  membershipPending,
  notificationsOn,
  setNotificationsOn,
  tribeInfo,
}) => {
  const isPrivate = tribeInfo?.visibility === 'private';
  const isMember = Boolean(tribeInfo?.joined);
  const displayName = tribeInfo?.name ?? 'Communauté';
  const memberCount = tribeInfo?.membersCount ?? 0;
  const [reportOpen, setReportOpen] = useState(false);
  const { setSelectedTribeId, isAuthenticated } = useAppStore();
  const { setActiveTab, openAuthModal } = useUIStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const openCreatePost = () => {
    if (!isAuthenticated) { openAuthModal(); return; }
    if (tribeInfo?.id) setSelectedTribeId(tribeInfo.id);
    setActiveTab('Create');
  };


  return (
    <>
      {/* 2. Tribe Info and Controls Bar */}
      <div className="mt-4 px-6 py-4 border border-app-border dark:border-zinc-800 shrink-0 bg-white dark:bg-zinc-900 rounded-[20px] shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <ProfileAvatar alt={`${displayName} Community Logo`} size="lg" glow="brand" shape="cloud" />
          <div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-app-black dark:text-zinc-100 flex items-center gap-2">
              v/{displayName}
              {isPrivate ? (
                <span
                  className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-app-gray dark:text-zinc-300"
                  title="Communauté privée"
                >
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Privée
                </span>
              ) : (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Active matchmaking live" />
              )}
            </h2>
            <p className="text-xs text-app-gray dark:text-zinc-400 font-bold uppercase tracking-widest mt-0.5">
              {memberCount > 0 ? `${memberCount} membres` : 'Communauté'}
            </p>
          </div>
          </div>

          {/* Buttons Controls */}
          <div className="flex items-center gap-2">
            {isMember && (
            <Button variant="outline" onClick={openCreatePost} className="text-xs font-black rounded-full px-4.5 py-2 hover:bg-zinc-50 dark:hover:bg-zinc-800 flex items-center gap-1.5 dark:border-zinc-800 dark:text-zinc-200 cursor-pointer">
              <Plus className="w-3.5 h-3.5 stroke-[3]" />
              Create Post
            </Button>
            )}

            <button
              type="button"
              aria-pressed={notificationsOn}
              aria-label={notificationsOn ? 'Couper les notifications' : 'Recevoir les notifications'}
              onClick={() => setNotificationsOn(!notificationsOn)}
              className={`w-9.5 h-9.5 rounded-full border border-app-border dark:border-zinc-800 flex items-center justify-center cursor-pointer transition-colors ${
                notificationsOn
                  ? 'bg-zinc-50 dark:bg-zinc-800 text-app-black dark:text-white'
                  : 'bg-white dark:bg-zinc-900 text-app-gray hover:text-app-black dark:hover:text-zinc-200'
              }`}
              title={notificationsOn ? "Mute notifications" : "Receive notifications"}
            >
              {notificationsOn ? <Bell className="w-4.5 h-4.5" /> : <BellOff className="w-4.5 h-4.5" />}
            </button>

            {joinAction && joinAction.kind !== 'owner' && (
              <button
                type="button"
                data-testid="tribu-join-button"
                disabled={joinAction.disabled || membershipPending}
                aria-busy={membershipPending}
                aria-label={joinAction.hint}
                title={joinAction.hint}
                onClick={() => (joinAction.kind === 'leave' ? setLeaveOpen(true) : onJoinAction(joinAction.kind))}
                className={`px-5 py-2.5 rounded-full text-xs font-black tracking-wider transition-all flex items-center gap-1.5 ${
                  joinAction.disabled || membershipPending ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'
                } ${
                  'bg-zinc-100 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-600 text-app-black dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                {membershipPending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                {joinAction.label}
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                title="Options de la communauté"
                aria-label="Options de la communauté"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-9.5 h-9.5 rounded-full border border-app-border dark:border-zinc-800 flex items-center justify-center text-app-gray hover:text-app-black dark:hover:text-white cursor-pointer bg-white dark:bg-zinc-900"
              >
                <MoreHorizontal className="w-4.5 h-4.5" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl z-20 py-1">
                  <button type="button" onClick={() => { setMenuOpen(false); setShareOpen(true); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    <Share2 className="h-4 w-4 text-app-gray" />
                    Partager la communauté
                  </button>
                  <button type="button" onClick={() => { setMenuOpen(false); setReportOpen(true); }} className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                    <Flag className="h-4 w-4 text-app-gray" />
                    Signaler la communauté
                  </button>
                  {isMember && tribeInfo?.role !== 'owner' && tribeInfo?.role !== 'moderator' && (
                    <button type="button" onClick={() => { setMenuOpen(false); setRequestOpen(true); }} className="w-full px-4 py-2.5 text-left text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                      Demande de modérateur
                    </button>
                  )}
                  {(tribeInfo?.role === 'owner' || tribeInfo?.role === 'moderator') && (
                    <button type="button" onClick={() => { setMenuOpen(false); setSelectedTribeId(tribeInfo.id); navigate('CommunityManage'); }} className="w-full px-4 py-2.5 text-left text-sm font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
                      Manage community
                    </button>
                  )}
                </div>
              )}
            </div>

          </div>
        </div>
      </div>

      <ShareModal
        open={shareOpen}
        shareUrl={`${window.location.origin}/community/${tribeInfo?.id ?? ''}`}
        shareText={displayName}
        onClose={() => setShareOpen(false)}
      />
      <TribuLeaveModal
        open={leaveOpen}
        tribeName={displayName}
        pending={membershipPending}
        onClose={() => setLeaveOpen(false)}
        onConfirm={() => { setLeaveOpen(false); onJoinAction('leave'); }}
      />
      <TribuReportModal open={reportOpen} tribeId={tribeInfo?.id ?? ''} tribeName={displayName} onClose={() => setReportOpen(false)} />
      <TribuModeratorRequestModal
        open={requestOpen}
        tribeName={displayName}
        onClose={() => setRequestOpen(false)}
        onSubmit={async (comment) => { await tribuService.requestModerator(tribeInfo?.id ?? '', comment); }}
      />
    </>
  );
};
