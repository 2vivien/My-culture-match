import { api } from './api';

export type FollowStatus = 'NONE' | 'PENDING' | 'ACCEPTED';

export interface FollowUser {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  isPrivate: boolean;
  mutualCount: number;
  mutualUsername: string | null;
  reason?: string;
  myFollowStatus?: FollowStatus;
  isFollowingMe?: boolean;
  createdAt?: string;
  country?: string | null;
}

export interface FollowRequestsResponse {
  requests: FollowUser[];
  count: number;
  avatars: string[];
}

export interface FollowSuggestionsResponse {
  suggestions: FollowUser[];
}

export interface FollowStateResponse {
  status: FollowStatus;
  isFollowingMe: boolean;
  isPrivate: boolean;
}

export interface FollowStateBatchItem extends FollowStateResponse {
  userId: string;
}

export interface FollowListResponse {
  items: FollowUser[];
  nextCursor: string | null;
}

export const followService = {
  getState(targetId: string) {
    return api.get<FollowStateResponse>(`/api/follows/status/${targetId}`);
  },
  /** Statuts en lot (une requête pour jusqu'à 50 ids, borne serveur) : carte des présences. */
  getStates(ids: string[]) {
    return api.get<{ states: FollowStateBatchItem[] }>(`/api/follows/statuses?ids=${ids.map(encodeURIComponent).join(',')}`);
  },
  getRequests() {
    return api.get<FollowRequestsResponse>('/api/follows/requests');
  },
  getSuggestions() {
    return api.get<FollowSuggestionsResponse>('/api/follows/suggestions');
  },
  follow(targetId: string) {
    return api.post<{ status: FollowStatus; following: boolean }>(`/api/users/${targetId}/follow`);
  },
  unfollow(targetId: string) {
    return api.delete<{ status: FollowStatus; following: boolean }>(`/api/users/${targetId}/follow`);
  },
  acceptRequest(requesterId: string) {
    return api.post<{ success: true }>(`/api/follows/requests/${requesterId}/accept`);
  },
  declineRequest(requesterId: string) {
    return api.delete<{ success: true }>(`/api/follows/requests/${requesterId}`);
  },
  dismissSuggestion(targetId: string) {
    return api.post<{ success: true }>(`/api/follows/suggestions/${targetId}/dismiss`);
  },
  getFollowers(userId: string, cursor?: string) {
    return api.get<FollowListResponse>(`/api/follows/followers/${userId}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  },
  getFollowing(userId: string, cursor?: string) {
    return api.get<FollowListResponse>(`/api/follows/following/${userId}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
  },
  setPrivacy(isPrivate: boolean) {
    return api.patch<{ isPrivate: boolean; promoted: number }>('/api/follows/me/privacy', { isPrivate });
  },
  block(targetId: string) {
    return api.post<{ success: true }>(`/api/follows/${targetId}/block`);
  },
};
