import { api } from './api';

export type ReportTargetType = 'user' | 'post' | 'comment' | 'message' | 'place';
export type ReportReason = 'harassment' | 'spam' | 'hate_speech' | 'nsfw' | 'violence' | 'other';

export const reportService = {
  async create(input: { targetType: ReportTargetType; targetId: string; reason: ReportReason; description?: string }): Promise<{ id: string; status: string }> {
    return api.post('/api/reports', input);
  },
};
