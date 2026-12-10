import { z } from 'zod';

/** Feedback explicite sur une communauté : pass (faible) ou hide/mute/report (fort). */
export const feedbackKinds = ['pass', 'hide', 'mute', 'report'] as const;
export type FeedbackKind = (typeof feedbackKinds)[number];

export const communityFeedbackSchema = z.object({
  kind: z.enum(feedbackKinds),
}).strict();
