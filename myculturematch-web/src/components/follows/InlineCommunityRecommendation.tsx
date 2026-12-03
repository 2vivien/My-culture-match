import { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import type { TribeOption } from '@/src/types/createPost';
import { tribuService } from '@/src/services/tribuService';
import { useAppStore } from '@/src/stores/useAppStore';
import { useUIStore } from '@/src/stores/useUIStore';
import { navigate } from '@/src/lib/router';

interface Props {
  tribes: TribeOption[];
}

/** Ancien design des recommandations en carte, mais pour des communautés. */
export const InlineCommunityRecommendation = ({ tribes }: Props) => {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const { isAuthenticated, setSelectedTribeId } = useAppStore();
  const { openAuthModal } = useUIStore();

  const picked = useMemo(() => {
    const pool = tribes.filter((t) => !dismissed.includes(t.id));
    return [...pool].sort(() => Math.random() - 0.5).slice(0, 4);
  }, [tribes, dismissed]);

  if (picked.length === 0) return null;

  const open = (id: string) => { setSelectedTribeId(id); navigate('Tribu', id); };

  const join = async (id: string) => {
    if (!isAuthenticated) { openAuthModal(); return; }
    try {
      await tribuService.join(id);
      setJoined((prev) => [...prev, id]);
    } catch { /* déjà membre */ }
  };

  return (
    <div className="px-4 py-4">
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-black text-app-black dark:text-zinc-100">Communautés recommandées</h3>
          <button
            type="button"
            onClick={() => navigate('CommunitiesManage')}
            className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white cursor-pointer"
          >
            Tout voir
          </button>
        </div>
        <div className="hide-scrollbar flex gap-3 overflow-x-auto pb-1">
          {picked.map((tribe) => (
            <article key={tribe.id} className="relative w-[168px] shrink-0 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-center">
              <button
                type="button"
                onClick={() => setDismissed((prev) => [...prev, tribe.id])}
                title="Masquer cette recommandation"
                className="absolute right-1.5 top-1.5 z-10 rounded-full p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => open(tribe.id)} className="mx-auto block cursor-pointer">
                <ProfileAvatar src={tribe.avatar} alt={tribe.name} size="lg" glow="brand" shape="cloud" />
              </button>
              <button type="button" onClick={() => open(tribe.id)} className="mt-2 block w-full truncate text-sm font-bold text-app-black dark:text-zinc-100 cursor-pointer">
                v/{tribe.name}
              </button>
              <p className="mt-0.5 line-clamp-2 h-8 text-[11px] text-zinc-500">Communauté culturelle</p>
              <button
                type="button"
                onClick={() => void join(tribe.id)}
                className="mt-2 w-full rounded-lg border border-zinc-300 dark:border-zinc-700 px-3 py-1.5 text-xs font-bold text-app-black dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
              >
                {joined.includes(tribe.id) ? 'Rejoint' : 'Rejoindre'}
              </button>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
