import type { LocationCheckin } from '@/src/services/locationCheckinsService';

/** Amis fictifs de développement : positions fixes autour du centre exploré, aucun aléatoire. */
const MOCK_FRIENDS = [
  { userId: 'mock-amina', name: 'Amina Diallo', username: 'amina.diallo', avatar: 'https://i.pravatar.cc/96?img=47', note: 'Au marché ce matin', latOffset: 0.021, lonOffset: -0.032, expiresInHours: 2, closeFriend: false },
  { userId: 'mock-karim', name: 'Karim Benali', username: 'karim.benali', avatar: 'https://i.pravatar.cc/96?img=12', note: 'Petit café tranquille', latOffset: -0.045, lonOffset: 0.028, expiresInHours: 4, closeFriend: false },
  { userId: 'mock-lea', name: 'Léa Moreau', username: 'lea.moreau', avatar: 'https://i.pravatar.cc/96?img=44', note: 'En balade au parc', latOffset: 0.058, lonOffset: 0.047, expiresInHours: 6, closeFriend: true },
  { userId: 'mock-hugo', name: 'Hugo Petit', username: 'hugo.petit', avatar: 'https://i.pravatar.cc/96?img=68', note: 'À côté de la librairie', latOffset: -0.068, lonOffset: -0.052, expiresInHours: 8, closeFriend: false },
  { userId: 'mock-nour', name: 'Nour Haddad', username: 'nour.haddad', avatar: 'https://i.pravatar.cc/96?img=32', note: 'De retour dans le quartier', latOffset: 0.034, lonOffset: 0.076, expiresInHours: 10, closeFriend: true },
] as const;

/** Check-ins d'amis mockés (dev uniquement) centrés sur le point de zone courant. */
export function buildDevMockCheckins(center: { lat: number; lon: number }): LocationCheckin[] {
  const now = Date.now();
  const updatedAt = new Date(now).toISOString();
  return MOCK_FRIENDS.map((friend) => ({
    userId: friend.userId,
    name: friend.name,
    username: friend.username,
    avatar: friend.avatar,
    note: friend.note,
    latitude: center.lat + friend.latOffset,
    longitude: center.lon + friend.lonOffset,
    visibility: null,
    isCloseFriendsOnly: friend.closeFriend,
    expiresAt: new Date(now + friend.expiresInHours * 3_600_000).toISOString(),
    updatedAt,
  }));
}
