export type NotificationTargetType = 'post' | 'tribe' | 'profile' | 'conversation';

export interface NotificationItem {
  id: string;
  user: {
    /** Vide si l'acteur est supprimé, bloqué ou non consultable. */
    id: string;
    name: string;
    username: string;
    avatar: string;
    action: string;
    /** Texte affiché après l'action (jamais un identifiant technique). */
    target: string;
    subText?: string;
  };
  /** Destination sûre fournie par le backend, à router à l'ouverture. */
  targetType?: NotificationTargetType | null;
  targetId?: string | null;
  type: 'comment' | 'invite' | 'like' | 'generation' | 'request' | 'match';
  time: string;
  isUnread?: boolean;
  /** Action encore valide côté backend (demande/invitation existante). */
  actionable?: boolean;
}
