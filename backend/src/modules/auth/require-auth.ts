import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import { AppError } from '../../shared/utils/AppError';
import { getSession } from './auth.service';
import { SESSION_COOKIE } from './session.service';

export type AuthContext = {
  userId: string;
  email: string;
  /** Rôle relu par getSession — réutilisé par requireAdmin dans la même requête. */
  role?: string;
};

declare module 'hono' {
  interface ContextVariableMap {
    auth: AuthContext;
  }
}

/**
 * Middleware d'authentification : lit le cookie de session (ou le header
 * Authorization: Bearer), vérifie la session et expose c.get('auth').
 */
export async function requireAuth(c: Context, next: Next) {
  // Déjà vérifiée dans cette requête (plusieurs modules montés sur /api
  // enchaînent leur propre requireAuth) : la session, sa révocation et le
  // bannissement ont été contrôlés au premier passage, on réutilise le
  // contexte au lieu de relire l'utilisateur en base à chaque fois.
  if (c.get('auth')?.userId) {
    await next();
    return;
  }

  const cookieToken = getCookie(c, SESSION_COOKIE);
  const authHeader = c.req.header('Authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;

  const token = cookieToken ?? bearerToken;
  if (!token) throw AppError.unauthorized();

  const session = await getSession(token);
  if (!session) throw AppError.unauthorized('Session invalide ou expirée');

  if (session.user.bannedAt) {
    throw AppError.forbidden('Ce compte a été banni pour non-respect des règles.', 'ACCOUNT_BANNED');
  }

  c.set('auth', { userId: session.user.id, email: session.user.email, role: session.user.role });
  await next();
}
