import React, { useEffect, useMemo } from 'react';
import { ToggleRow } from '../rows/ToggleRow';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { useLanguages } from '@/src/services/geo.service';
import { useSettings } from '@/src/hooks/useSettings';
import { useAppStore } from '@/src/stores/useAppStore';

export const PreferencesSection: React.FC = () => {
  const { language, autoplayVideos, onUpdateSettings } = useSettings();
  const setLocale = useAppStore((s) => s.setLocale);
  const { data: libLanguages, isLoading } = useLanguages();

  // La langue restaurée depuis le serveur s'applique au document et au store.
  useEffect(() => {
    document.documentElement.lang = language;
    setLocale(language);
  }, [language, setLocale]);

  const languageOptions = useMemo(
    () =>
      (libLanguages ?? [])
        .map((l) => ({ value: l.code, label: l.native }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [libLanguages]
  );

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h2 className="text-sm uppercase font-extrabold tracking-wider text-app-gray dark:text-zinc-500 mb-4">
          App Experience
        </h2>
        <div className="divide-y divide-app-border/40 dark:divide-zinc-800/40">
          <div className="py-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-sm font-extrabold text-app-black dark:text-zinc-400">Display Language</span>
            <div className="w-full sm:w-64">
              <SearchableSelect
                options={languageOptions}
                value={language}
                onChange={(value) => void onUpdateSettings({ language: value as string })}
                placeholder="Choisir une langue..."
                loading={isLoading}
                inputClassName="px-3.5 py-2 text-sm rounded-xl"
              />
            </div>
          </div>
        </div>
      </div>
      <div>
        <h2 className="text-sm uppercase font-extrabold tracking-wider text-app-gray dark:text-zinc-500 mb-4">
          Media Autoplay
        </h2>
        <div className="divide-y divide-app-border/40 dark:divide-zinc-800/40">
          <ToggleRow
            title="Autoplay Videos"
            description="Automatically play videos when opening a story"
            isActive={autoplayVideos}
            onToggle={() => void onUpdateSettings({ autoplayVideos: !autoplayVideos })}
          />
        </div>
      </div>
    </div>
  );
};
