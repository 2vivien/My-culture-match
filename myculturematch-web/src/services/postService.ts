import type { TribeOption, PostSubmission } from '@/src/types/createPost';
import type { PollResults } from '@/src/types/post';

/** Champs éditables d'un post (PATCH /api/posts/:id). Les absents ne sont pas modifiés. */
export interface UpdatePostPayload {
  title?: string;
  body?: string;
  linkUrl?: string;
  tags?: string[];
  pollQuestion?: string;
  pollOptions?: string[];
  /** `null` retire la date de clôture (sondage rouvert). */
  pollClosesAt?: string | null;
}
import { api } from './api';
import { fallbackAvatar } from '@/src/lib/media';
import { slugifyTag } from '@/src/lib/slug';

/** Réponse paginée du backend GET /api/tribes : { tribes, nextCursor }. */
interface BackendTribeList {
  tribes?: Array<{ id: string; name: string; avatar?: string | null }>;
}

export const postService = {
  /** GET /api/tribes/mine — tribus de l'utilisateur (owner d'abord) pour la sidebar. */
  async getMyTribes(): Promise<TribeOption[]> {
    const data = await api.get<{ tribes?: Array<{ id: string; name: string; avatar?: string | null }> }>(
      '/api/tribes/mine',
    );
    return (data?.tribes ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      avatar: t.avatar ?? fallbackAvatar(t.name) ?? '',
    }));
  },

  async getTribes(): Promise<TribeOption[]> {
    // Le backend renvoie { tribes: [...], nextCursor } — on normalise en tableau.
    const data = await api.get<BackendTribeList | TribeOption[]>('/api/tribes');
    const list = Array.isArray(data) ? data : (data?.tribes ?? []);
    return list.map((t) => ({
      id: t.id,
      name: t.name,
      avatar: t.avatar ?? fallbackAvatar(t.name) ?? '',
    }));
  },

  /**
   * POST /api/posts — le schéma backend (zod strict) attend :
   * { type, title? (3..200), body?, mediaUrls?, linkUrl?, tribeId?, tags?,
   *   pollQuestion?, pollOptions?, pollClosesAt? }.
   * Tags convertis au format slug (^[a-z0-9-]+$), sinon ils sont rejetés.
   */
  async submitPost(data: PostSubmission): Promise<{ success: boolean }> {
    const payload: Record<string, unknown> = { type: data.type };
    // Le titre est optionnel pour certains types, mais s'il est fourni il doit
    // contenir au moins 3 caractères (validation zod backend).
    const title = data.title.trim().slice(0, 200);
    if (title.length >= 3) payload.title = title;
    if (data.tribeId) payload.tribeId = data.tribeId;
    if (data.tribeId && data.flairId) payload.flairId = data.flairId;
    if (data.body?.trim()) payload.body = data.body.trim().slice(0, 5000);
    if (data.mediaUrl) payload.mediaUrls = [data.mediaUrl];
    if (data.linkUrl?.trim()) payload.linkUrl = data.linkUrl.trim();
    const tags = (data.tags ?? []).map(slugifyTag).filter(Boolean).slice(0, 5);
    if (tags.length > 0) payload.tags = tags;

    // Sondage : question + 2 à 6 options non vides, clôture facultative.
    if (data.pollQuestion?.trim()) payload.pollQuestion = data.pollQuestion.trim().slice(0, 300);
    if (data.pollOptions) {
      const options = data.pollOptions.map((option) => option.trim()).filter(Boolean).slice(0, 6);
      if (options.length >= 2) payload.pollOptions = options;
    }
    if (data.pollClosesAt) payload.pollClosesAt = data.pollClosesAt;

    return api.post<{ success: boolean }>('/api/posts', payload);
  },

  /** POST /api/posts/:id/save — toggle du signet. */
  async toggleSave(postId: string): Promise<{ saved: boolean; saves: number }> {
    return api.post(`/api/posts/${encodeURIComponent(postId)}/save`);
  },

  /** POST /api/posts/:id/share — comptabilise le partage. */
  async sharePost(postId: string): Promise<{ shared: boolean; shares: number }> {
    return api.post(`/api/posts/${encodeURIComponent(postId)}/share`);
  },

  /** DELETE /api/posts/:id — suppression (modération). */
  async deletePost(postId: string): Promise<void> {
    await api.delete(`/api/posts/${postId}`);
  },

  /** PATCH /api/posts/:id — édition par l'auteur (titre, contenu, lien, tags, sondage). */
  async updatePost(postId: string, payload: UpdatePostPayload): Promise<void> {
    await api.patch<unknown>(`/api/posts/${postId}`, payload);
  },

  /** GET /api/posts/:id/poll/results — options, votes agrégés et vote du lecteur. */
  async getPollResults(postId: string): Promise<PollResults> {
    return api.get<PollResults>(`/api/posts/${postId}/poll/results`);
  },

  /** POST /api/posts/:id/poll/vote — enregistre/remplace le vote du lecteur. */
  async votePoll(postId: string, optionIndex: number): Promise<PollResults> {
    return api.post<PollResults>(`/api/posts/${postId}/poll/vote`, { optionIndex });
  },
};
