import type { PostItem, TribeRule, TribeModerator } from '@/src/types/tribu';
import { api } from './api';
import type { TribeInfo } from '@/src/hooks/useTribu';
import { fallbackAvatar } from '@/src/lib/media';
import { normalizeFlair, type Flair, type TribeRole, type TribeVisibility } from '@/src/lib/tribeAccess';

interface BackendTribeDetail {
  id: string;
  name: string;
  tag: string;
  description: string | null;
  membersCount: number;
  visitorsCount?: number;
  postsCount?: number;
  createdAt: string;
  joined: boolean;
  socialLinks?: Record<string, string>;
  avatar?: string | null;
  visibility?: TribeVisibility;
  requestPending?: boolean;
  role?: string | null;
}

/** HydratedPost du backend (GET /api/tribes/:id/posts). */
interface BackendHydratedPost {
  id: string;
  author: { id?: string; name?: string; username?: string; avatar?: string | null };
  type?: string;
  title?: string | null;
  body?: string | null;
  text?: string | null;
  mediaUrls?: string[];
  image?: string | null;
  linkUrl?: string | null;
  tags?: string[];
  score?: number;
  comments?: number;
  myVote?: number;
  createdAt?: string;
  pollQuestion?: string | null;
  pollOptions?: string[] | null;
  pollClosesAt?: string | null;
  flair?: { id: string; name: string; color: string } | null;
  pinned?: boolean;
}

export interface JoinRequest {
  userId: string;
  name: string;
  username: string | null;
  avatar: string | null;
  createdAt: string;
}

export interface JoinResult {
  joined: boolean;
  requested?: boolean;
  membersCount: number;
}

const TAG_COLORS = [
  'bg-[#e77259]/10 text-[#e77259]',
  'bg-violet-500/10 text-violet-500',
  'bg-emerald-500/10 text-emerald-600',
  'bg-sky-500/10 text-sky-600',
];

function mapPost(p: BackendHydratedPost): PostItem {
  const tag = (p.tags ?? [])[0] ?? 'Post';
  const pollQuestion = p.pollQuestion ?? undefined;
  return {
    id: p.id,
    authorId: p.author?.id,
    author: p.author?.name ?? 'Membre',
    authorUsername: p.author?.username,
    authorAvatar: p.author?.avatar ?? null,
    createdAt: p.createdAt,
    timeAgo: p.createdAt ? relativeDays(p.createdAt) : '',
    title: p.title ?? pollQuestion ?? (p.body ?? '').slice(0, 60) ?? 'Post',
    tagText: `#${tag}`,
    tagColor: TAG_COLORS[(tag.length + tag.charCodeAt(0)) % TAG_COLORS.length],
    body: p.body ?? undefined,
    mediaUrl: p.mediaUrls?.[0] ?? p.image ?? undefined,
    tags: p.tags ?? [],
    upvotes: p.score ?? 0,
    commentsCount: p.comments ?? 0,
    hasUpvoted: (p.myVote ?? 0) === 1,
    type: p.type ?? undefined,
    linkUrl: p.linkUrl ?? undefined,
    pollQuestion,
    pollOptions: p.pollOptions?.filter(Boolean) ?? undefined,
    pollClosesAt: p.pollClosesAt ?? undefined,
    flair: normalizeFlair(p.flair),
    pinned: Boolean(p.pinned),
  };
}

function relativeDays(dateStr: string): string {
  const mins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (mins < 1) return "à l'instant";
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} j`;
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function normalizeRole(role: unknown): TribeRole {
  if (role === 'owner') return 'owner';
  if (typeof role === 'string' && role.startsWith('moderator')) return 'moderator';
  return role === 'member' ? 'member' : null;
}

const enc = encodeURIComponent;

export const tribuService = {
  async fetchTribeInfo(tribeId?: string): Promise<TribeInfo | null> {
    if (!tribeId) return null;
    const t = await api.get<BackendTribeDetail>(`/api/tribes/${tribeId}`);
    return {
      id: t.id,
      name: t.name,
      tag: t.tag ?? '',
      description: t.description ?? null,
      membersCount: t.membersCount ?? 0,
      visitorsCount: t.visitorsCount ?? 0,
      postsCount: t.postsCount ?? 0,
      createdAt: t.createdAt,
      joined: Boolean(t.joined),
      socialLinks: t.socialLinks ?? {},
      avatar: t.avatar ?? null,
      visibility: t.visibility === 'private' ? 'private' : 'public',
      requestPending: Boolean(t.requestPending),
      role: normalizeRole(t.role),
      canDeletePosts: typeof t.role === 'string' && (t.role === 'owner' || t.role.includes('delete')),
    };
  },

  /** GET /api/tribes/:id/posts[?sort=&flairId=] — tri côté serveur ; 403 TRIBE_PRIVATE pour un non-membre d'une tribu privée. */
  async fetchPostsPage(tribeId: string, sort: 'new' | 'hot' | 'top' | 'controversial' = 'new', flairId?: string | null, cursor?: string): Promise<{ posts: PostItem[]; nextCursor: string | null }> {
    const params = new URLSearchParams({ sort });
    if (flairId) params.set('flairId', flairId);
    if (cursor) params.set('cursor', cursor);
    const data = await api.get<{ posts: BackendHydratedPost[]; nextCursor: string | null }>(`/api/tribes/${enc(tribeId)}/posts?${params.toString()}`);
    return { posts: (data.posts ?? []).map(mapPost), nextCursor: data.nextCursor ?? null };
  },

  async fetchPosts(tribeId?: string, sort: 'new' | 'hot' | 'top' | 'controversial' = 'new', flairId?: string | null): Promise<PostItem[]> {
    if (!tribeId) return [];
    return (await this.fetchPostsPage(tribeId, sort, flairId)).posts;
  },

  async fetchRules(tribeId?: string): Promise<TribeRule[]> {
    if (!tribeId) return [];
    const data = await api.get<{ rules: TribeRule[] } | TribeRule[]>(`/api/tribes/${tribeId}/rules`);
    const rules = Array.isArray(data) ? data : (data.rules ?? []);
    return Array.isArray(rules) ? rules : [];
  },

  async fetchModerators(tribeId?: string): Promise<TribeModerator[]> {
    if (!tribeId) return [];
    const data = await api.get<{ moderators: Array<{ userId: string; role: string; name: string }> } | Array<{ userId: string; role: string; name: string }>>(
      `/api/tribes/${tribeId}/moderators`,
    );
    const mods = Array.isArray(data) ? data : (data.moderators ?? []);
    return Array.isArray(mods)
      ? mods.map((m) => ({ id: m.userId, name: m.name, role: m.role, avatar: fallbackAvatar(m.name) ?? '' }))
      : [];
  },

  /** POST /api/tribes/:id/moderator-requests/:requestId/resolve — accepter ou refuser une candidature. */
  async resolveModeratorRequest(tribeId: string, requestId: string, action: 'accept' | 'decline', permissions: string[] = []): Promise<void> {
    await api.post(`/api/tribes/${enc(tribeId)}/moderator-requests/${enc(requestId)}/resolve`, { action, permissions });
  },

  /** POST /api/tribes/:id/report — signaler la communauté. */
  async reportTribe(tribeId: string, reason: string): Promise<void> {
    await api.post(`/api/tribes/${enc(tribeId)}/report`, { reason });
  },

  /** POST /api/tribu/posts/:id/upvote — toggle upvote, renvoie le nouveau score. */
  /** POST /api/tribes/:id/moderators — nommer un modérateur avec ses droits. */
  async promoteModerator(tribeId: string, userId: string, permissions: string[] = []): Promise<void> {
    await api.post(`/api/tribes/${enc(tribeId)}/moderators`, { userId, permissions });
  },

  /** Modération : sanctions et signalements. */
  async getMembers(tribeId: string): Promise<Array<{ userId: string; name: string; username: string; avatar: string | null; role: string }>> {
    const data = await api.get<{ members: Array<{ userId: string; name: string; username: string; avatar: string | null; role: string }> }>(`/api/tribes/${enc(tribeId)}/members`);
    return data.members ?? [];
  },

  async inviteToTribe(tribeId: string, userId: string): Promise<void> {
    await api.post(`/api/tribes/${enc(tribeId)}/invites`, { userId });
  },

  async getTribeNotifications(tribeId: string): Promise<boolean> {
    const data = await api.get<{ enabled: boolean }>(`/api/tribes/${enc(tribeId)}/notifications`);
    return data.enabled;
  },

  async setTribeNotifications(tribeId: string, enabled: boolean): Promise<boolean> {
    const data = await api.patch<{ enabled: boolean }>(`/api/tribes/${enc(tribeId)}/notifications`, { enabled });
    return data.enabled;
  },

  async getSanctions(tribeId: string): Promise<Array<{ userId: string; kind: string; reason: string | null; expiresAt: string | null }>> {
    const data = await api.get<Array<{ userId: string; kind: string; reason: string | null; expiresAt: string | null }> | { sanctions: Array<{ userId: string; kind: string; reason: string | null; expiresAt: string | null }> }>(`/api/tribes/${tribeId}/sanctions`);
    return Array.isArray(data) ? data : (data.sanctions ?? []);
  },

  async sanction(tribeId: string, userId: string, kind: 'ban' | 'mute', reason?: string, days?: number): Promise<void> {
    await api.post(`/api/tribes/${tribeId}/sanctions`, { userId, kind, ...(reason ? { reason } : {}), ...(days ? { days } : {}) });
  },

  async liftSanction(tribeId: string, userId: string): Promise<void> {
    await api.delete(`/api/tribes/${tribeId}/sanctions/${userId}`);
  },

  async getReports(tribeId: string): Promise<Array<{ id: string; reason: string | null; status: string; createdAt: string }>> {
    const data = await api.get<Array<{ id: string; reason: string | null; status: string; createdAt: string }> | { reports: Array<{ id: string; reason: string | null; status: string; createdAt: string }> }>(`/api/tribes/${tribeId}/reports`);
    return Array.isArray(data) ? data : (data.reports ?? []);
  },

  /** POST /api/tribes/:id/reports/:reportId/resolve — persiste la décision de modération d'un signalement. */
  async resolveTribeReport(tribeId: string, reportId: string, action: 'dismissed' | 'actioned'): Promise<void> {
    await api.post(`/api/tribes/${tribeId}/reports/${reportId}/resolve`, { action });
  },

  /** POST /api/tribes/:id/moderator-request — candidate als modérateur. */
  async requestModerator(tribeId: string, comment?: string): Promise<{ requested: boolean }> {
    return api.post(`/api/tribes/${tribeId}/moderator-request`, { comment });
  },

  /** GET /api/tribes/:id/moderator-requests — owner/moderateur uniquement. */
  async getModeratorRequests(tribeId: string): Promise<Array<{ id: string; userId: string; name: string; comment: string | null; createdAt: string }>> {
    const data = await api.get<{ requests: Array<{ id: string; userId: string; name: string; comment: string | null; createdAt: string }> }>(`/api/tribes/${tribeId}/moderator-requests`);
    return data.requests ?? [];
  },

  /** PATCH /api/tribes/:id — modifier la communauté (owner). */
  async updateTribe(tribeId: string, patch: Record<string, unknown>): Promise<unknown> {
    return api.patch(`/api/tribes/${tribeId}`, patch);
  },

  async votePost(postId: string, value: 1 | -1): Promise<{ myVote: number; score: number }> {
    return api.post<{ myVote: number; score: number }>(`/api/tribu/posts/${postId}/upvote`, { value });
  },

  /** POST /api/posts/:id/comments — commentaire réel sur un post de tribu. */
  async addComment(postId: string, text: string): Promise<{ commentId: string }> {
    return api.post<{ commentId: string }>(`/api/posts/${postId}/comments`, { text });
  },

  // ── Adhésion (C7) ──────────────────────────────────────────

  /** POST /api/tribes/:id/join — publique : adhésion directe ; privée : demande en attente. */
  async join(tribeId: string): Promise<JoinResult> {
    return api.post<JoinResult>(`/api/tribes/${enc(tribeId)}/join`);
  },

  /** DELETE /api/tribes/:id/leave. */
  async leave(tribeId: string): Promise<{ left: boolean }> {
    return api.delete<{ left: boolean }>(`/api/tribes/${enc(tribeId)}/leave`);
  },

  /** DELETE /api/tribes/:id/join-request — retire sa demande (tribu privée). */
  async cancelJoinRequest(tribeId: string): Promise<{ cancelled: boolean }> {
    return api.delete<{ cancelled: boolean }>(`/api/tribes/${enc(tribeId)}/join-request`);
  },

  /** GET /api/tribes/:id/join-requests — modérateur+. */
  async getJoinRequests(tribeId: string): Promise<JoinRequest[]> {
    const data = await api.get<{ requests?: JoinRequest[] }>(`/api/tribes/${enc(tribeId)}/join-requests`);
    return Array.isArray(data?.requests) ? data.requests : [];
  },

  /** POST /api/tribes/:id/join-requests/:userId/(approve|decline) — modérateur+. */
  async resolveJoinRequest(
    tribeId: string,
    userId: string,
    approve: boolean,
  ): Promise<{ approved: boolean; membersCount: number }> {
    return api.post<{ approved: boolean; membersCount: number }>(
      `/api/tribes/${enc(tribeId)}/join-requests/${enc(userId)}/${approve ? 'approve' : 'decline'}`,
    );
  },

  /** PATCH /api/tribes/:id — réglage de visibilité (owner). */
  async setVisibility(tribeId: string, visibility: TribeVisibility): Promise<{ visibility: TribeVisibility }> {
    return api.patch<{ visibility: TribeVisibility }>(`/api/tribes/${enc(tribeId)}`, { visibility });
  },

  // ── Flairs (C8) ────────────────────────────────────────────

  /** GET /api/tribes/:id/flairs. */
  async getFlairs(tribeId: string): Promise<Flair[]> {
    const data = await api.get<{ flairs?: unknown[] }>(`/api/tribes/${enc(tribeId)}/flairs`);
    return (Array.isArray(data?.flairs) ? data.flairs : [])
      .map(normalizeFlair)
      .filter((f): f is Flair => f !== null);
  },

  /** POST /api/tribes/:id/flairs — modérateur+. */
  async createFlair(tribeId: string, input: { name: string; color: string }): Promise<Flair | null> {
    const created = await api.post<unknown>(`/api/tribes/${enc(tribeId)}/flairs`, input);
    return normalizeFlair(created);
  },

  /** DELETE /api/tribes/:id/flairs/:flairId — modérateur+. */
  async deleteFlair(tribeId: string, flairId: string): Promise<{ deleted: boolean }> {
    return api.delete<{ deleted: boolean }>(`/api/tribes/${enc(tribeId)}/flairs/${enc(flairId)}`);
  },

  /** PUT /api/tribes/:id/posts/:postId/flair — auteur ou modérateur ; flairId null retire le flair. */
  async setPostFlair(tribeId: string, postId: string, flairId: string | null): Promise<{ flairId: string | null }> {
    return api.put<{ flairId: string | null }>(
      `/api/tribes/${enc(tribeId)}/posts/${enc(postId)}/flair`,
      { flairId },
    );
  },

  /** POST/DELETE /api/tribes/:id/posts/:postId/pin — modérateur+ ; réservé aux annonces. */
  async pinPost(tribeId: string, postId: string, pinned: boolean): Promise<{ pinned: boolean }> {
    const url = `/api/tribes/${enc(tribeId)}/posts/${enc(postId)}/pin`;
    return pinned ? api.post<{ pinned: boolean }>(url, {}) : api.delete<{ pinned: boolean }>(url);
  },
};
