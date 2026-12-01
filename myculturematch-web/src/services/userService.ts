import type { CurrentUser } from '@/src/types/user';
import { api } from './api';

export const userService = {
  async fetchUserById(id: string): Promise<CurrentUser> {
    return api.get<CurrentUser>(`/api/users/${id}`);
  },

  async fetchCurrentUser(): Promise<CurrentUser> {
    return api.get<CurrentUser>('/api/users/me');
  },

  async updateProfile(patch: Record<string, unknown>): Promise<CurrentUser> {
    return api.patch<CurrentUser>('/api/users/me', patch);
  },

  /** Droit d'accès (RGPD) : toutes les données personnelles, secrets retirés côté serveur. 3 exports par heure. */
  async exportData(): Promise<unknown> {
    return api.get<unknown>('/api/users/me/export');
  },

  /** Envoie un code de ré-authentification à l'email du compte avant suppression. */
  async requestDeleteCode(): Promise<{ success: true }> {
    return api.post<{ success: true }>('/api/users/me/delete-otp');
  },

  /** Suppression définitive : phrase de confirmation + code reçu par email. */
  async deleteAccount(otp: string, confirm: string): Promise<unknown> {
    return api.delete<unknown>('/api/users/me', { otp, confirm });
  },
};
