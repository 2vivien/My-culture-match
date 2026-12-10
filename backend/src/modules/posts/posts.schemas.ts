import { z } from 'zod';

export const POST_TYPES = ['Text', 'Images', 'Link', 'Repost', 'discussion', 'question', 'story', 'recommendation', 'resource', 'announcement', 'poll'] as const;
export type PostType = (typeof POST_TYPES)[number];

const TAG_REGEX = /^[a-z0-9-]+$/;

const basePostFields = {
  title: z.string().trim().min(3, 'Titre : 3 caractères minimum').max(1000, 'Titre : 1000 caractères maximum').optional(),
  body: z.string().trim().max(5000, 'Contenu : 5000 caractères maximum').optional(),
  mediaUrls: z.array(z.string().url()).min(1, 'Au moins un média requis').max(10, '10 médias maximum').optional(),
  linkUrl: z.string().url('URL invalide').optional(),
  tribeId: z.string().trim().min(1).optional(),
  /** Flair de la tribu (nécessite tribeId). */
  flairId: z.string().trim().min(1).optional(),
  tags: z.array(z.string().regex(TAG_REGEX, 'Tag : lettres minuscules, chiffres ou tirets uniquement')).max(5, '5 tags maximum').optional(),
  /** Champs spécifiques au type `poll`. */
  pollQuestion: z.string().trim().min(3, 'Question du sondage : 3 caractères minimum').max(1000, 'Question du sondage : 1000 caractères maximum').optional(),
  pollOptions: z.array(z.string().trim().min(1, 'Option vide').max(100, 'Option : 100 caractères maximum')).min(2, 'Au moins 2 options').max(6, '6 options maximum').optional(),
  pollClosesAt: z.string().datetime({ offset: true }).optional(),
};

/** POST /api/posts — création d'une post (ou d'un repost). */
export const createPostSchema = z
  .object({
    type: z.enum(POST_TYPES),
    ...basePostFields,
    /** Requis si type=Repost : le post original à repartager. */
    originalPostId: z.string().trim().min(1).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.type === 'Repost' && !val.originalPostId) {
      ctx.addIssue({ code: 'custom', path: ['originalPostId'], message: "originalPostId est requis pour un repost" });
    }
    if (val.type === 'poll') {
      if (!val.pollQuestion?.trim()) {
        ctx.addIssue({ code: 'custom', path: ['pollQuestion'], message: "pollQuestion est requis pour un sondage" });
      }
      if (!val.pollOptions || val.pollOptions.length < 2 || val.pollOptions.length > 6) {
        ctx.addIssue({ code: 'custom', path: ['pollOptions'], message: "Un sondage nécessite entre 2 et 6 options" });
      } else if (new Set(val.pollOptions.map((option) => option.trim().toLocaleLowerCase())).size !== val.pollOptions.length) {
        ctx.addIssue({ code: 'custom', path: ['pollOptions'], message: "Les options d’un sondage doivent être uniques" });
      }
    }
    if (['discussion', 'story', 'recommendation'].includes(val.type) && !val.body?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['body'], message: "Ce type de publication nécessite un contenu" });
    }
    if (val.type === 'question' && !val.body?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['body'], message: "Un post question nécessite un contenu" });
    }
    if (val.type === 'announcement' && !val.title?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['title'], message: "Un post annonce nécessite un titre" });
    }
    if (val.type === 'resource' && !val.linkUrl && !val.body?.trim()) {
      ctx.addIssue({ code: 'custom', path: ['linkUrl'], message: "Un post ressource nécessite une URL ou un contenu" });
    }
  });

export type CreatePostInput = z.infer<typeof createPostSchema>;

/**
 * PATCH /api/posts/:id — édition par l'auteur.
 * Les champs absents ne sont pas modifiés. `pollClosesAt: null` rouvre un sondage sans date.
 */
export const updatePostSchema = z
  .object({
    title: basePostFields.title,
    body: basePostFields.body,
    linkUrl: basePostFields.linkUrl,
    tags: basePostFields.tags,
    pollQuestion: basePostFields.pollQuestion,
    pollOptions: basePostFields.pollOptions,
    pollClosesAt: z.string().datetime({ offset: true }).nullable().optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.pollOptions) {
      const normalized = val.pollOptions.map((option) => option.trim().toLocaleLowerCase());
      if (new Set(normalized).size !== normalized.length) {
        ctx.addIssue({ code: 'custom', path: ['pollOptions'], message: "Les options d’un sondage doivent être uniques" });
      }
    }
  });

export type UpdatePostInput = z.infer<typeof updatePostSchema>;

/** POST /api/posts/:id/comments */
export const createCommentSchema = z
  .object({
    text: z.string().trim().min(1, 'Commentaire vide').max(2000, 'Commentaire : 2000 caractères maximum'),
    parentId: z.string().trim().min(1).optional(),
  })
  .strict();

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const updateCommentSchema = z.object({ text: z.string().trim().min(1).max(2000) }).strict();

/** GET /api/posts/:id/comments — pagination cursor. */
export const listCommentsQuerySchema = z.object({
  cursor: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  /** `new` (défaut, historique) : plus récents d'abord ; `best` / `top` / `old` : arbre trié, curseur = décalage. */
  sort: z.enum(['best', 'top', 'new', 'old']).default('new'),
});

/** POST /api/posts/:id/comments/:commentId/vote. */
export const commentVoteSchema = z.object({ value: z.union([z.literal(1), z.literal(-1)]) }).strict();
