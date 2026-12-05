import { api } from './api';
import type { TribeItem, FollowedUserItem, ImagePost, VideoPost } from '@/src/types/explore';

export interface ExploreData {
  tribes: TribeItem[];
  moreTribes: TribeItem[];
  following: FollowedUserItem[];
  images: ImagePost[];
  videos: VideoPost[];
}

export const exploreService = {
  async getExploreData(): Promise<ExploreData> {
    return api.get<ExploreData>('/api/explore');
  },
};
