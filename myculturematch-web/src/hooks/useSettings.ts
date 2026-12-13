import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { settingsService, type SettingsPatch } from '@/src/services/settingsService';
import type { UserSettings } from '@/src/types/settings';

export type SettingsTab = 'Account' | 'Profile' | 'Privacy' | 'Trust & Safety' | 'Preferences' | 'Notifications' | 'Email';

export function useSettings() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<SettingsTab>('Account');
  const [email, setEmailState] = useState('');
  const [gender, setGenderState] = useState('');
  const [isEditingGender, setIsEditingGender] = useState(false);
  const [isEditingLocation, setIsEditingLocation] = useState(false);
  const { data: settings, isLoading, error } = useQuery({ queryKey: ['settings'], queryFn: settingsService.getSettings, staleTime: 1000 * 60 * 5 });

  /** État confirmé par le serveur : on remplace le cache par la réponse du PUT/2FA. */
  const applyConfirmed = (saved: UserSettings) => queryClient.setQueryData<UserSettings>(['settings'], saved);

  /** Mise à jour générique des préférences simples (langue, autoplay…) : confirme par la réponse serveur. */
  const onUpdateSettings = async (patch: SettingsPatch) => { applyConfirmed(await settingsService.updateSettings(patch)); };

  const setGender = async (val: string) => { setGenderState(val); applyConfirmed(await settingsService.updateSettings({ gender: val })); };
  const setLocationType = async (val: string) => { applyConfirmed(await settingsService.updateSettings({ locationType: val })); };

  // 2FA : parcours TOTP dédié — jamais le PUT settings (le schéma strict le rejette).
  const startTwoFactor = () => settingsService.startTwoFactor();
  const verifyTwoFactor = async (code: string) => {
    const saved = await settingsService.verifyTwoFactor(code);
    applyConfirmed(saved);
    return saved;
  };
  const disableTwoFactor = async (code: string) => {
    const saved = await settingsService.disableTwoFactor(code);
    applyConfirmed(saved);
    return saved;
  };

  return { activeTab, setActiveTab, email, onEmailChanged: setEmailState, gender, setGender, isEditingGender, setIsEditingGender, locationType: settings?.locationType ?? '', setLocationType, isEditingLocation, setIsEditingLocation, googleConnected: settings?.googleConnected ?? false, appleConnected: settings?.appleConnected ?? false, twoFactor: settings?.twoFactor ?? false, language: settings?.language ?? 'fr', autoplayVideos: settings?.autoplayVideos ?? true, onUpdateSettings, onStartTwoFactor: startTwoFactor, onVerifyTwoFactor: verifyTwoFactor, onDisableTwoFactor: disableTwoFactor, isLoading, error };
}
