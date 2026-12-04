import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAppStore } from '@/src/stores/useAppStore';
import { userService } from '@/src/services/userService';
import { connectionsService } from '@/src/services/connectionsService';
import { useFollowState } from '@/src/hooks/useFollows';
import type { FollowStatus } from '@/src/services/followService';
import type { CurrentUser } from '@/src/types/user';

const COUNTRY_CODES: Record<string, string> = {
  benin: 'bj', 'new zealand': 'nz', senegal: 'sn', ethiopia: 'et',
  mexico: 'mx', japan: 'jp', france: 'fr', jordan: 'jo',
  morocco: 'ma', brazil: 'br', usa: 'us', uk: 'gb', 'united kingdom': 'gb',
  canada: 'ca', australia: 'au', germany: 'de', spain: 'es', italy: 'it',
  'south korea': 'kr', china: 'cn', india: 'in', egypt: 'eg',
  'ivory coast': 'ci', ghana: 'gh', nigeria: 'ng', kenya: 'ke',
  tanzania: 'tz', peru: 'pe', colombia: 'co', argentina: 'ar',
  chile: 'cl', norway: 'no', sweden: 'se', denmark: 'dk',
  togo: 'tg', cameroon: 'cm', mali: 'ml', 'burkina faso': 'bf',
  guinea: 'gn', niger: 'ne', 'united states': 'us',
};

const COUNTRY_CITIES: Record<string, string> = {
  benin: 'Cotonou', 'new zealand': 'Wellington', senegal: 'Dakar',
  ethiopia: 'Addis Ababa', mexico: 'Mexico City', jordan: 'Amman',
  usa: 'New York', peru: 'Cusco', morocco: 'Casablanca',
  brazil: 'Rio de Janeiro', france: 'Paris', japan: 'Tokyo',
  uk: 'London', 'united kingdom': 'London', canada: 'Toronto',
  australia: 'Sydney', germany: 'Berlin', spain: 'Madrid',
  italy: 'Rome', 'south korea': 'Seoul', china: 'Beijing',
  india: 'Mumbai', egypt: 'Cairo', nigeria: 'Lagos', kenya: 'Nairobi',
};

function getCountryCode(location: string): string {
  const loc = location.toLowerCase().trim();
  if (/^[a-z]{2}$/.test(loc)) return loc;
  for (const [key, code] of Object.entries(COUNTRY_CODES)) {
    if (loc.includes(key)) return code;
  }
  return 'us';
}

function getCityAndCountry(location: string): { city: string; country: string } {
  if (location.includes(',')) {
    const parts = location.split(',');
    return { city: parts[0]?.trim() ?? '', country: parts[1]?.trim() ?? '' };
  }
  if (location.includes(' - ')) {
    const parts = location.split(' - ');
    return { city: parts[0], country: parts[1] };
  }
  const loc = location.toLowerCase().trim();
  for (const [key, city] of Object.entries(COUNTRY_CITIES)) {
    if (loc === key) return { city, country: location };
  }
  return { city: location, country: location };
}

function hydrateCurrentUser(id: string, apiUser: Partial<CurrentUser> | undefined, fallback: CurrentUser): CurrentUser {
  return {
    id: apiUser?.id ?? fallback.id ?? id,
    name: apiUser?.name ?? fallback.name ?? 'Utilisateur',
    username: apiUser?.username ?? fallback.username ?? 'user',
    avatar: apiUser?.avatar ?? fallback.avatar ?? '',
    locale: apiUser?.locale ?? fallback.locale ?? 'fr',
    level: apiUser?.level ?? fallback.level ?? 1,
    glow: (apiUser?.glow ?? fallback.glow ?? 'none') as CurrentUser['glow'],
    tribes: apiUser?.tribes ?? fallback.tribes ?? [],
    postsCount: apiUser?.postsCount ?? fallback.postsCount ?? 0,
    culturesCount: apiUser?.culturesCount ?? fallback.culturesCount ?? 0,
    tribesCount: apiUser?.tribesCount ?? fallback.tribesCount ?? 0,
    location: apiUser?.location ?? fallback.location ?? '',
    residenceCountry: apiUser?.residenceCountry ?? fallback.residenceCountry ?? null,
    residenceRegion: apiUser?.residenceRegion ?? fallback.residenceRegion ?? null,
    residenceCity: apiUser?.residenceCity ?? fallback.residenceCity ?? null,
    residenceSource: apiUser?.residenceSource ?? fallback.residenceSource ?? null,
    country: apiUser?.country ?? (apiUser as { roots?: { country?: string } | null } | undefined)?.roots?.country ?? fallback.country ?? '',
    bio: apiUser?.bio ?? fallback.bio ?? null,
    age: (apiUser as { age?: number | null })?.age ?? fallback.age ?? null,
    birthdate: (apiUser as { birthdate?: string | null })?.birthdate ?? fallback.birthdate ?? null,
    gender: (apiUser as { gender?: string | null })?.gender ?? fallback.gender ?? null,
    region: (apiUser as { region?: string | null })?.region ?? fallback.region ?? null,
    village: (apiUser as { village?: string | null })?.village ?? fallback.village ?? null,
    languages: (apiUser as { languages?: string[] | null })?.languages ?? fallback.languages ?? null,
    seeking: (apiUser as { seeking?: string | null })?.seeking ?? fallback.seeking ?? null,
    ethnicity: (apiUser as { ethnicity?: string | null })?.ethnicity ?? fallback.ethnicity ?? null,
    socialLinks: (apiUser as { socialLinks?: Record<string, string> | null })?.socialLinks ?? fallback.socialLinks ?? null,
    occupation: apiUser?.occupation ?? fallback.occupation ?? null,
    values: apiUser?.values ?? fallback.values ?? null,
    preference: apiUser?.preference ?? fallback.preference ?? null,
    diaspora: apiUser?.diaspora ?? fallback.diaspora ?? null,
    familyQuiz: apiUser?.familyQuiz ?? fallback.familyQuiz ?? null,
    situation: apiUser?.situation ?? fallback.situation ?? null,
    criteria: apiUser?.criteria ?? fallback.criteria ?? null,
    intention: (apiUser as { intention?: string | null })?.intention ?? fallback.intention ?? null,
    interestedCount: apiUser?.interestedCount ?? fallback.interestedCount ?? 0,
    companionsCount: apiUser?.companionsCount ?? fallback.companionsCount ?? 0,
    followersCount: apiUser?.followersCount ?? fallback.followersCount ?? 0,
    followingCount: apiUser?.followingCount ?? fallback.followingCount ?? 0,
    role: apiUser?.role ?? fallback.role ?? 'user',
  };
}

/** Statut de connexion réel avec un autre utilisateur (API connections). */
function useConnectionState(targetId: string, isOwn: boolean) {
  const { data: companions } = useQuery({
    queryKey: ['connections', 'companions'],
    queryFn: connectionsService.getCompanions,
    enabled: !isOwn,
    staleTime: 1000 * 60 * 3,
  });

  const isConnected = Boolean(companions?.some((c) => c.id === targetId));
  // 'sent' = demande déjà émise (on ne re-vérifie pas les 'request' sortants côté API pour l'instant)
  const [pendingSent, setPendingSent] = useState(false);

  useEffect(() => {
    setPendingSent(false);
  }, [targetId]);

  return {
    connectionState: (isConnected ? 'connected' : pendingSent ? 'pending' : 'none') as 'none' | 'pending' | 'connected',
    connect: async () => {
      if (isConnected || pendingSent) return;
      await connectionsService.sendRequest(targetId);
      setPendingSent(true);
    },
  };
}

export function useProfile() {
  const {
    selectedProfileUserId,
    profileActiveTab: activeTab,
    setProfileActiveTab: setActiveTab,
    currentUser,
  } = useAppStore();

  // 'user-current' est le placeholder du store persisté : on le remplace par le
  // vrai id courant pour que l'API renvoie les VRAIES stats (jamais des mocks).
  const fallbackId = currentUser.id === 'user-current' ? selectedProfileUserId : currentUser.id;
  const targetId = selectedProfileUserId && selectedProfileUserId !== 'user-current' ? selectedProfileUserId : (fallbackId ?? 'user-current');

  // La réponse dépend des droits du lecteur : le cache doit être propre au
  // couple (viewer, profil consulté), jamais seulement à la cible.
  const profileCacheKey = `profile:${currentUser.id}:${targetId}`;
  const { data: apiUser, isLoading: isUserLoading, refetch: refetchUser } = useQuery<Partial<CurrentUser>>({
    queryKey: ['user', currentUser.id, targetId],
    queryFn: async () => {
      const data = await userService.fetchUserById(targetId);
      try { localStorage.setItem(profileCacheKey, JSON.stringify(data)); } catch { /* cache indisponible */ }
      return data;
    },
    // Affichage immédiat au retour sur un profil déjà visité, sans données d'un autre membre.
    placeholderData: () => {
      try {
        const cached = localStorage.getItem(profileCacheKey);
        return cached ? (JSON.parse(cached) as Partial<CurrentUser>) : undefined;
      } catch {
        return undefined;
      }
    },
    enabled: !!targetId,
    staleTime: 1000 * 30,
  });

  const isOwnProfile = targetId === currentUser.id;
  // Un profil public ne doit JAMAIS hériter des données du profil connecté :
  // si l'API échoue ou renvoie un profil partiel, on reste neutre.
  const publicFallback = {
    id: targetId,
    name: 'Utilisateur',
    username: 'user',
    avatar: '',
    locale: 'fr',
    level: 1,
    glow: 'orange',
    tribes: [],
    postsCount: 0,
    culturesCount: 0,
    tribesCount: 0,
    location: '',
    country: '',
    bio: null,
    age: null,
    interestedCount: 0,
    companionsCount: 0,
    followersCount: 0,
    followingCount: 0,
    role: 'user',
  } as CurrentUser;
  const user = hydrateCurrentUser(targetId, apiUser, isOwnProfile ? currentUser : publicFallback);

  const { connectionState, connect } = useConnectionState(targetId, isOwnProfile);
  const followState = useFollowState(isOwnProfile ? null : targetId);
  const followStatus: FollowStatus = followState.data?.status ?? 'NONE';

  const toggleConnection = () => {
    if (isOwnProfile || connectionState === 'connected') return;
    connect().catch(() => undefined);
  };

  return {
    user,
    currentUser,
    activeTab,
    setActiveTab,
    connectionState,
    toggleConnection,
    followStatus,
    isFollowingMe: followState.data?.isFollowingMe ?? false,
    isPrivateProfile: followState.data?.isPrivate ?? false,
    refetchUser,
    isUserLoading,
    getCountryCode,
    getCityAndCountry,
    isOwnProfile,
  };
}
