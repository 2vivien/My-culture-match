import { api } from './api';
import { setAuthToken, clearAuthToken } from './auth.token';
import { userService } from './userService';
import { useAppStore } from '@/src/stores/useAppStore';
import { clearPersonalCaches } from '@/src/lib/session-cache';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  username: string | null;
  avatar: string | null;
  emailVerified: boolean;
  role: 'user' | 'moderator' | 'admin' | 'superadmin';
  bannedAt: string | null;
}

export interface VerifyOtpResponse {
  token: string;
  user: AuthUser;
  isNewUser: boolean;
}

export interface TwoFactorRequiredResponse {
  twoFactorRequired: true;
  ticket: string;
  user: AuthUser;
}

export type LoginResponse = VerifyOtpResponse | TwoFactorRequiredResponse;

export interface SessionResponse {
  user: AuthUser;
  token: string;
}

export const authService = {
  restoreSession(): boolean {
    // Le cookie HttpOnly authentifie la requête : aucun token persistant requis.
    this.getSession()
      .then(async (session) => {
        // L'identité peut avoir changé depuis la dernière session : on ne
        // réutilise jamais un cache produit sous un autre compte.
        clearPersonalCaches();
        setAuthToken(session.token);
        const store = useAppStore.getState();
        store.loginUser({
          id: session.user.id,
          name: session.user.name ?? session.user.email,
          username: session.user.username ?? session.user.email.split('@')[0] ?? 'user',
          avatar: session.user.avatar ?? undefined,
          role: session.user.role,
        });
        store.setAuthenticated(true);
        // Le profil complet (username à jour, pays, tribus…) vient de /api/users/me.
        // L'onboarding repart de la valeur serveur (profileCompleted) : jamais forcée
        // à « terminé » — un membre au profil incomplet doit retrouver l'onboarding.
        // La relecture est attendue par la chaîne : authChecked ne passe à true
        // qu'après, donc ni la garde ni le rendu ne tranchent avant la réponse.
        try {
          const me = await userService.fetchCurrentUser();
          store.loginUser({
            name: me.name,
            username: me.username,
            avatar: me.avatar ?? undefined,
            location: me.location ?? '',
            country: me.country ?? '',
            level: me.level,
            tribes: me.tribes ?? [],
            // Ne jamais écraser le rôle de la session par une valeur absente.
            ...(me.role ? { role: me.role } : {}),
          });
          // Absent (ancienne réponse) = on conserve l'ancien comportement ; seul un
          // `false` explicite du serveur rouvre l'onboarding.
          store.setOnboarded(me.profileCompleted !== false);
        } catch {
          store.setOnboarded(true);
        }
      })
      .catch(() => {
        clearAuthToken();
        useAppStore.getState().setAuthenticated(false);
      })
      .finally(() => useAppStore.getState().setAuthChecked(true));

    return true;
  },

  async sendOtp(email: string): Promise<{ success: boolean; cooldown: number }> {
    return api.post<{ success: boolean; cooldown: number }>('/api/auth/send-otp', { email });
  },

  async verifyOtp(email: string, code: string): Promise<LoginResponse> {
    const result = await api.post<LoginResponse>('/api/auth/verify-otp', { email, code });
    if ('token' in result) setAuthToken(result.token);
    return result;
  },

  async verifyTwoFactor(ticket: string, code: string): Promise<VerifyOtpResponse> {
    const result = await api.post<VerifyOtpResponse>('/api/auth/2fa/verify', { ticket, code });
    setAuthToken(result.token);
    return result;
  },

  async loginWithGoogle(idToken: string): Promise<LoginResponse> {
    const result = await api.post<LoginResponse>('/api/auth/google', { idToken });
    if ('token' in result) setAuthToken(result.token);
    return result;
  },

  async loginWithApple(idToken: string): Promise<LoginResponse> {
    const result = await api.post<LoginResponse>('/api/auth/apple', { idToken });
    if ('token' in result) setAuthToken(result.token);
    return result;
  },

  async getSession(): Promise<SessionResponse> {
    return api.get<SessionResponse>('/api/auth/session');
  },

  async logout(): Promise<void> {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Session locale nettoyée même si le serveur est injoignable
    }
    clearAuthToken();
    clearPersonalCaches();
    const store = useAppStore.getState();
    store.logout();
  },

  isEmailValid(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  },
};
