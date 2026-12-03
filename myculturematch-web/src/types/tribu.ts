export interface PostItem {
  id: string;
  /** Id de l'auteur (permet de savoir si l'utilisateur courant peut éditer). */
  authorId?: string;
  author: string;
  authorUsername?: string;
  authorAvatar?: string | null;
  createdAt?: string;
  timeAgo: string;
  title: string;
  tagText: string;
  tagColor: string;
  body?: string;
  mediaUrl?: string;
  tags?: string[];
  upvotes: number;
  commentsCount: number;
  hasUpvoted?: boolean;
  /** Type backend (Text, Images, Link, discussion, poll, …). */
  type?: string;
  /** Lien externe (types Link / resource / recommendation). */
  linkUrl?: string;
  /** Sondage (type `poll`). */
  pollQuestion?: string;
  pollOptions?: string[];
  pollClosesAt?: string;
  /** Flair de la tribu (couleur déjà validée #RRGGBB). */
  flair?: { id: string; name: string; color: string } | null;
  /** Annonce épinglée par un modérateur (triée en tête). */
  pinned?: boolean;
}

export interface TribeRule {
  number: number;
  title: string;
  desc: string;
}

export interface TribeModerator {
  id: string;
  name: string;
  role: string;
  avatar: string;
}
