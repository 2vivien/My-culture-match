import type { LocationCheckin } from '@/src/services/locationCheckinsService';

/** Amis fictifs de développement : positions fixes autour du centre exploré, aucun aléatoire. */
const MOCK_FRIENDS = [
  { userId: 'mock-amina', name: 'Amina Diallo', username: 'amina.diallo', avatar: 'https://i.pravatar.cc/96?img=47', note: 'Au marché ce matin', latOffset: 0.021, lonOffset: -0.032, expiresInHours: 2, closeFriend: false },
  { userId: 'mock-karim', name: 'Karim Benali', username: 'karim.benali', avatar: 'https://i.pravatar.cc/96?img=12', note: 'Petit café tranquille', latOffset: -0.045, lonOffset: 0.028, expiresInHours: 4, closeFriend: false },
  { userId: 'mock-lea', name: 'Léa Moreau', username: 'lea.moreau', avatar: 'https://i.pravatar.cc/96?img=44', note: 'En balade au parc', latOffset: 0.058, lonOffset: 0.047, expiresInHours: 6, closeFriend: true },
  { userId: 'mock-hugo', name: 'Hugo Petit', username: 'hugo.petit', avatar: 'https://i.pravatar.cc/96?img=68', note: 'À côté de la librairie', latOffset: -0.068, lonOffset: -0.052, expiresInHours: 8, closeFriend: false },
  { userId: 'mock-nour', name: 'Nour Haddad', username: 'nour.haddad', avatar: 'https://i.pravatar.cc/96?img=32', note: 'De retour dans le quartier', latOffset: 0.034, lonOffset: 0.076, expiresInHours: 10, closeFriend: true },
  { userId: 'mock-sophie', name: 'Sophie Lambert', username: 'sophie.lambert', avatar: 'https://i.pravatar.cc/96?img=25', note: 'Au bord du fleuve', latOffset: 0.082, lonOffset: -0.014, expiresInHours: 3, closeFriend: true },
  { userId: 'mock-moussa', name: 'Moussa Diallo', username: 'moussa.diallo', avatar: 'https://i.pravatar.cc/96?img=53', note: 'Retour du marché', latOffset: -0.021, lonOffset: 0.093, expiresInHours: 5, closeFriend: false },
  { userId: 'mock-emma', name: 'Emma Roche', username: 'emma.roche', avatar: 'https://i.pravatar.cc/96?img=31', note: 'Promenade au jardin', latOffset: 0.041, lonOffset: 0.088, expiresInHours: 7, closeFriend: true },
  { userId: 'mock-ibrahim', name: 'Ibrahim Cissé', username: 'ibrahim.cisse', avatar: 'https://i.pravatar.cc/96?img=59', note: 'En terrasse', latOffset: -0.089, lonOffset: -0.021, expiresInHours: 9, closeFriend: false },
  { userId: 'mock-clara', name: 'Clara Fontaine', username: 'clara.fontaine', avatar: 'https://i.pravatar.cc/96?img=41', note: 'Sortie de dernière minute', latOffset: 0.012, lonOffset: -0.087, expiresInHours: 12, closeFriend: false },
  { userId: 'mock-yasmine', name: 'Yasmine Kébé', username: 'yasmine.kebe', avatar: 'https://i.pravatar.cc/96?img=49', note: 'En visite chez des amis', latOffset: -0.057, lonOffset: 0.061, expiresInHours: 14, closeFriend: true },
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
