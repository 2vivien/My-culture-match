export interface PostAuthor {
  id: string;
  name: string;
  username: string;
  avatar: string;
  location: string;
}

export interface Post {
  id: string;
  author: PostAuthor;
  text: string;
  /** Titre renvoyé par le backend (posts). */
  title?: string;
  image?: string;
  likes: number;
  comments: number;
  views: number;
  date: string;
  createdAt: string;
  tribe?: { id: string; name: string; avatar?: string | null };
  tags?: string[];
  likedByMe?: boolean;
  /** Type de post ('Repost' pour un repost, types structurés Community V2). */
  type?: string;
  /** Lien externe (types Link / resource / recommendation). */
  linkUrl?: string;
  /** Sondage (type `poll`). */
  pollQuestion?: string;
  pollOptions?: string[];
  pollClosesAt?: string;
  /** Post original hydraté si type=Repost. */
  originalPost?: Post | null;
}

/** Option agrégée d'un sondage (GET /api/posts/:id/poll/results). */
export interface PollOptionResult {
  index: number;
  text: string;
  votes: number;
  /** Pourcentage arrondi à l'entier (0 quand aucun vote). */
  percentage: number;
}

/** Résultats d'un sondage pour le lecteur courant. */
export interface PollResults {
  pollId: string;
  question: string;
  options: PollOptionResult[];
  totalVotes: number;
  closed: boolean;
  closesAt: string | null;
  /** Option choisie par le lecteur (null s'il n'a pas voté). */
  myVote: number | null;
}
