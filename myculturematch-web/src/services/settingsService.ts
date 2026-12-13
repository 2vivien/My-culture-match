import type { UserSettings } from '@/src/types/settings';
import { api } from './api';

/** Champs acceptés par PUT /api/settings (settingsPatchSchema, strict).
 * twoFactor/googleConnected/appleConnected n'y sont PAS acceptés : la 2FA passe
 * par /2fa/start|verify|disable et les comptes liés sont en lecture seule. */
export interface SettingsPatch {
  gender?: string;
  locationType?: string;
  theme?: 'light' | 'dark' | 'system';
  language?: string;
  notificationsEnabled?: boolean;
  autoplayVideos?: boolean;
}

export interface TwoFactorStartResult {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

export const settingsService = {
  async getSettings(): Promise<UserSettings> {
    return api.get<UserSettings>('/api/settings');
  },

  async updateSettings(data: SettingsPatch): Promise<UserSettings> {
    return api.put<UserSettings>('/api/settings', data);
  },

  async startTwoFactor(): Promise<TwoFactorStartResult> {
    return api.post<TwoFactorStartResult>('/api/settings/2fa/start');
  },

  async verifyTwoFactor(code: string): Promise<UserSettings> {
    return api.post<UserSettings>('/api/settings/2fa/verify', { code });
  },

  async disableTwoFactor(code: string): Promise<UserSettings> {
    return api.post<UserSettings>('/api/settings/2fa/disable', { code });
  },

  async requestEmailChange(newEmail: string): Promise<EmailChangeRequestResult> {
    return api.post<EmailChangeRequestResult>('/api/settings/email/request', { newEmail });
  },

  async confirmEmailChange(newEmail: string, code: string): Promise<UserSettings> {
    return api.post<UserSettings>('/api/settings/email/change', { newEmail, code });
  },
};

export interface EmailChangeRequestResult {
  sentTo: string;
  expiresInSeconds: number;
}
