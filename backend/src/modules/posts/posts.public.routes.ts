import { Hono, type Context } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { getCookie } from 'hono/cookie';
import { getSession } from '../auth/auth.service';
import { SESSION_COOKIE } from '../auth/session.service';
import { getPostById, listComments } from './posts.service';
import { listCommentsQuerySchema } from './posts.schemas';

/**
 * Lectures publiques d'un post et de ses commentaires : aucun 401 pour un visiteur.
 * Monté AVANT le module /api/posts protégé, uniquement pour ces deux GET.
 */
export const publicPostsModule = new Hono();

async function viewerId(c: Context): Promise<string> {
  const bearer = c.req.header('Authorization')?.replace(/^Bearer\s+/i, '');
  const token = getCookie(c, SESSION_COOKIE) ?? bearer;
  if (!token) return '';
  const session = await getSession(token);
  return session?.user.id ?? '';
}

publicPostsModule.get('/:id', async (c) => {
  const post = await getPostById(c.req.param('id'), await viewerId(c));
  return c.json(post, 200);
});

publicPostsModule.get('/:id/comments', zValidator('query', listCommentsQuerySchema), async (c) => {
  const { cursor, limit, sort } = c.req.valid('query');
  const comments = await listComments(c.req.param('id'), cursor, limit, await viewerId(c), sort);
  return c.json(comments, 200);
});
