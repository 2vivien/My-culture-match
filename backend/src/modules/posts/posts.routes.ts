import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { requireAuth } from '../auth/require-auth';
import { createPostSchema, updatePostSchema, createCommentSchema, updateCommentSchema, listCommentsQuerySchema, commentVoteSchema } from './posts.schemas';
import { withIdempotency, idempotencyKeyFrom } from '../../shared/utils/idempotency';
import { pollRoutes } from './polls.routes';
import {
  createPost,
  updatePost,
  getPostById,
  toggleLike,
  addComment,
  updateComment,
  deleteComment,
  listComments,
  listCommentsByAuthor,
  voteComment,
  sharePost,
  toggleSave,
  removeSave,
  deletePost,
  listSaves,
} from './posts.service';

/** Routes /api/posts (auth requise). */
export const postsModule = new Hono();

postsModule.use('*', requireAuth);

// Routes des sondages (POST /:id/poll/vote, GET /:id/poll/results).
postsModule.route('/', pollRoutes);

// GET /api/posts/comments/by-author/:userId — commentaires écrits par un membre
// (déclaré avant '/:id' pour éviter l'interception par l'id de post).
postsModule.get(
  '/comments/by-author/:userId',
  zValidator('query', listCommentsQuerySchema),
  async (c) => {
    const { userId } = c.get('auth');
    const { cursor, limit } = c.req.valid('query');
    return c.json(await listCommentsByAuthor(c.req.param('userId'), userId, limit, cursor), 200);
  },
);

// POST /api/posts — création (idempotent)
postsModule.post('/', zValidator('json', createPostSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  const post = await withIdempotency(`posts:create:${userId}`, idempotencyKeyFrom(c), () =>
    createPost(userId, input),
  );
  return c.json(post, 201);
});

// GET /api/posts/saves/list — posts enregistrés par l'utilisateur
// (déclaré avant '/:id' pour que 'saves' ne soit pas intercepté comme id)
postsModule.get('/saves/list', async (c) => {
  const { userId } = c.get('auth');
  const limit = Math.min(50, Math.max(1, Number(c.req.query('limit') ?? 20) || 20));
  const saves = await listSaves(userId, limit, c.req.query('cursor'));
  return c.json(saves, 200);
});

// GET /api/posts/:id — détail
postsModule.get('/:id', async (c) => {
  const { userId } = c.get('auth');
  const post = await getPostById(c.req.param('id'), userId);
  return c.json(post, 200);
});

// PATCH /api/posts/:id — édition par l'auteur (titre, contenu, lien, tags, sondage)
postsModule.patch('/:id', zValidator('json', updatePostSchema), async (c) => {
  const { userId } = c.get('auth');
  const post = await updatePost(userId, c.req.param('id'), c.req.valid('json'));
  return c.json(post, 200);
});

// POST /api/posts/:id/like — toggle (idempotent)
postsModule.post('/:id/like', async (c) => {
  const { userId } = c.get('auth');
  const result = await withIdempotency(`posts:like:${userId}`, idempotencyKeyFrom(c), () =>
    toggleLike(userId, c.req.param('id')),
  );
  return c.json(result, 200);
});

// POST /api/posts/:id/comments — ajout (idempotent)
postsModule.post('/:id/comments', zValidator('json', createCommentSchema), async (c) => {
  const { userId } = c.get('auth');
  const input = c.req.valid('json');
  const result = await withIdempotency(
    `posts:comment:${userId}:${c.req.param('id')}`,
    idempotencyKeyFrom(c),
    () => addComment(userId, c.req.param('id'), input),
  );
  return c.json(result, 201);
});

// GET /api/posts/:id/comments — liste (cursor)
postsModule.get('/:id/comments', zValidator('query', listCommentsQuerySchema), async (c) => {
  const { cursor, limit, sort } = c.req.valid('query');
  const { userId } = c.get('auth');
  const result = await listComments(c.req.param('id'), cursor, limit, userId, sort);
  return c.json(result, 200);
});

// PATCH /api/posts/:id/comments/:commentId — auteur ou modérateur
postsModule.patch('/:id/comments/:commentId', zValidator('json', updateCommentSchema), async (c) => {
  const { userId } = c.get('auth');
  return c.json(await updateComment(userId, c.req.param('id'), c.req.param('commentId'), c.req.valid('json').text), 200);
});

// DELETE /api/posts/:id/comments/:commentId — auteur ou modérateur
postsModule.delete('/:id/comments/:commentId', async (c) => {
  const { userId } = c.get('auth');
  return c.json(await deleteComment(userId, c.req.param('id'), c.req.param('commentId')), 200);
});

// POST /api/posts/:id/comments/:commentId/vote — vote +1 / -1 (même valeur = retrait)
postsModule.post('/:id/comments/:commentId/vote', zValidator('json', commentVoteSchema), async (c) => {
  const { userId } = c.get('auth');
  const { value } = c.req.valid('json');
  return c.json(await voteComment(userId, c.req.param('id'), c.req.param('commentId'), value), 200);
});

// POST /api/posts/:id/share (idempotent)
postsModule.post('/:id/share', async (c) => {
  const { userId } = c.get('auth');
  const result = await withIdempotency(`posts:share:${userId}`, idempotencyKeyFrom(c), () =>
    sharePost(userId, c.req.param('id')),
  );
  return c.json(result, 200);
});

// POST /api/posts/:id/save — toggle signet
postsModule.post('/:id/save', async (c) => {
  const { userId } = c.get('auth');
  const result = await toggleSave(userId, c.req.param('id'));
  return c.json(result, 200);
});

// DELETE /api/posts/:id/save — retrait signet
postsModule.delete('/:id/save', async (c) => {
  const { userId } = c.get('auth');
  const result = await removeSave(userId, c.req.param('id'));
  return c.json(result, 200);
});

// DELETE /api/posts/:id — soft delete
postsModule.delete('/:id', async (c) => {
  const { userId } = c.get('auth');
  await deletePost(userId, c.req.param('id'));
  return c.json({ success: true }, 200);
});
