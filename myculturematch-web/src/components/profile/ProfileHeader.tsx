import React, { useState } from 'react';
import { Plus, Menu, UserPlus, Pencil, Share2 } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { FollowButton } from '@/src/components/follows/FollowButton';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import type { FollowStatus } from '@/src/services/followService';
import { ProfileShareModal } from './ProfileShareModal';
import { FollowListModal } from './FollowListModal';

const asFollowStatus = (value: string | FollowStatus): FollowStatus =>
  value === 'PENDING' || value === 'ACCEPTED' || value === 'NONE' ? value : 'NONE';

interface ProfileHeaderProps {
  user: any;
  followStatus?: FollowStatus;
  isFollowingMe?: boolean;
  isPrivateProfile?: boolean;
  onSendMessage: () => void;
  onTogglePanel: () => void;
  onEdit: () => void;
  getCountryCode: (location: string) => string;
}

const greyButton =
  'px-5 py-2.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 text-sm font-bold hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer active:scale-[0.98]';

/**
 * Profil façon Instagram : identité en haut, avatar à gauche, stats à droite,
 * bio pleine largeur, puis deux actions grises. Pas de story circles en bas.
 */
export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  user,
  followStatus = 'NONE',
  isFollowingMe = false,
  isPrivateProfile = false,
  onSendMessage,
  onTogglePanel,
  onEdit,
  getCountryCode,
}) => {
  const { currentUser } = useAppStore();
  const { setActiveTab } = useUIStore();
  const [shareOpen, setShareOpen] = useState(false);
  const [followTab, setFollowTab] = useState<'followers' | 'following' | null>(null);
  const isOwn = user.id === currentUser.id;
  const residenceParts = [user.residenceCity, user.residenceRegion, user.residenceCountry].filter(Boolean);
  const hasResidence = residenceParts.length > 0;

  const stats = [
    { label: 'Posts', value: user.postsCount ?? 0, tab: null as 'followers' | 'following' | null },
    { label: 'Followers', value: user.followersCount ?? 0, tab: 'followers' as const },
    { label: 'Following', value: user.followingCount ?? 0, tab: 'following' as const },
  ];

  return (
    <>
    <div className="bg-white dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 px-5 py-5">
      {/* Ligne supérieure : username + actions */}
      <div className="flex items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-lg font-black text-app-black dark:text-zinc-100 truncate">
            {user.username || user.name}
          </h1>
          {typeof user.online === 'boolean' && (
            <span
              role="img"
              aria-label={user.online ? 'En ligne' : 'Hors ligne'}
              className={`w-2 h-2 rounded-full shrink-0 ${user.online ? 'bg-emerald-500' : 'bg-zinc-400'}`}
            />
          )}
        </div>
        {isOwn && (
          <div className="flex items-center gap-5 shrink-0">
            <button
              onClick={() => setActiveTab('Create')}
              title="Create a post"
              className="cursor-pointer text-app-black dark:text-zinc-100 hover:text-zinc-500"
            >
              <Plus className="w-6 h-6" />
            </button>
            <button
              onClick={onTogglePanel}
              title="Ouvrir/fermer le panneau profil"
              className="cursor-pointer text-app-black dark:text-zinc-100 hover:text-zinc-500"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        )}
        {!isOwn && (
          <div className="flex items-center gap-3 shrink-0">
            <button onClick={() => setShareOpen(true)} className={`${greyButton} flex items-center gap-2`}>
              <Share2 className="w-4 h-4" /> Share
            </button>
            <button
              onClick={onTogglePanel}
              title="Ouvrir/fermer le panneau profil"
              className="cursor-pointer text-app-black dark:text-zinc-100 hover:text-zinc-500"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        )}
      </div>

      {/* Avatar + statistiques */}
      <div className="flex items-center gap-4 md:gap-6">
        <ProfileAvatar
          size="xl"
          shape="cloud"
          src={user.avatar}
          alt={user.name}
          glow="none"
          countryFlag={user.residenceCountry || user.country || user.location}
          countryCode={user.residenceCountry || user.country ? getCountryCode(user.residenceCountry || user.country || '') : undefined}
        />
        <div className="flex flex-wrap items-center gap-6 text-center md:text-left">
          {stats.map((stat) => (
            <button
              key={stat.label}
              type="button"
              disabled={!stat.tab}
              onClick={() => stat.tab && setFollowTab(stat.tab)}
              className={`text-center md:text-left bg-transparent border-none p-0 ${stat.tab ? 'cursor-pointer hover:opacity-70' : 'cursor-default'}`}
            >
              <p className="text-lg font-black text-app-black dark:text-zinc-100">{stat.value}</p>
              <p className="text-xs text-zinc-500">{stat.label}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Bio */}
      <div className="mt-5 text-sm text-app-black dark:text-zinc-100 space-y-0.5">
        <p className="font-bold">{user.name}</p>
        {user.bio && <p className="whitespace-pre-line text-zinc-700 dark:text-zinc-300">{user.bio}</p>}
      </div>

      {/* Résidence estimée ou déclarée : jamais confondue avec les origines. */}
      <div className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
        {hasResidence ? (
          <p>
            Résidence : {residenceParts.join(', ')}
            {user.residenceSource === 'ip' ? ' (estimée)' : ''}
          </p>
        ) : isOwn ? (
          <p>Aucune résidence renseignée.</p>
        ) : null}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center gap-2">
        {isOwn ? (
          <>
            <button onClick={onEdit} className={`${greyButton} flex-1 flex items-center justify-center gap-2`}>
              <Pencil className="w-4 h-4" />
              Edit profile
            </button>
            <button onClick={() => setShareOpen(true)} className={`${greyButton} flex-1 flex items-center justify-center gap-2`}>
              Share Profile
            </button>
            <button
              onClick={() => setActiveTab('Friends')}
              title="Find people"
              className="w-11 h-11 rounded-md bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center cursor-pointer hover:bg-zinc-200 dark:hover:bg-zinc-700"
            >
              <UserPlus className="w-4.5 h-4.5 text-zinc-700 dark:text-zinc-200" />
            </button>
          </>
        ) : (
          <>
            <div className="flex-1"><FollowButton targetId={user.id} status={asFollowStatus(followStatus)} isFollowingMe={isFollowingMe} isPrivate={isPrivateProfile} className="w-full" /></div>
            <button onClick={onSendMessage} className={`${greyButton} flex-1`}>
              Message
            </button>
          </>
        )}
      </div>

    </div>

      <ProfileShareModal
        open={shareOpen}
        profileId={user.id}
        profileName={user.name}
        onClose={() => setShareOpen(false)}
      />
      <FollowListModal
        open={followTab !== null}
        userId={user.id}
        initialTab={followTab ?? 'followers'}
        onClose={() => setFollowTab(null)}
      />
    </>
  );
};
