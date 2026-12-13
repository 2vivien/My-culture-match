import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, Check, UserMinus } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { useFollowActions } from '@/src/hooks/useFollows';
import type { FollowStatus } from '@/src/services/followService';

interface FollowButtonProps {
  targetId: string;
  status: FollowStatus;
  isFollowingMe?: boolean;
  isPrivate?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  onStatusChange?: (status: FollowStatus) => void;
}

const base =
  'inline-flex items-center justify-center gap-1 rounded-lg font-bold transition-all cursor-pointer active:scale-[0.97] disabled:opacity-60';

/** Bouton intelligent : Suivre / Suivre en retour / Demandé / Abonné(e). */
export const FollowButton = ({
  targetId,
  status,
  isFollowingMe = false,
  isPrivate = false,
  size = 'md',
  className = '',
  onStatusChange,
}: FollowButtonProps) => {
  const [local, setLocal] = useState<FollowStatus>(status);
  const [sheet, setSheet] = useState<'none' | 'cancel' | 'options'>('none');
  const [error, setError] = useState<string | null>(null);
  const { followAsync, unfollowAsync, dismiss } = useFollowActions();

  useEffect(() => { setLocal(status); }, [status]);

  const apply = (next: FollowStatus) => {
    setLocal(next);
    onStatusChange?.(next);
  };

  const label = local === 'ACCEPTED'
    ? 'Abonné(e) ✓'
    : local === 'PENDING'
      ? 'Demandé'
      : isFollowingMe ? 'Suivre en retour' : 'Suivre';

  const primary = local === 'NONE';
  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs min-w-[92px]' : 'px-4 py-2 text-sm min-w-[118px]';
  const colorClass = primary
    ? 'bg-[#0095F6] hover:bg-[#1877F2] text-white'
    : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-app-black dark:text-zinc-100';

  const handleClick = () => {
    if (local === 'ACCEPTED') { setSheet('options'); return; }
    if (local === 'PENDING') { setSheet('cancel'); return; }
    const optimistic: FollowStatus = isPrivate ? 'PENDING' : 'ACCEPTED';
    setError(null);
    apply(optimistic);
    void followAsync(targetId, isPrivate).catch((err: unknown) => {
      apply('NONE');
      // Refus de la préférence de réception de la cible (#376) : le message serveur fait foi.
      const code = (err as { code?: string } | null)?.code;
      setError(code === 'FOLLOW_REQUESTS_CLOSED'
        ? 'Cette personne n’accepte pas les demandes de suivi.'
        : 'Impossible d’envoyer cette demande pour le moment.');
    });
  };

  const confirmCancel = async () => {
    const previous = local;
    apply('NONE');
    setSheet('none');
    try { await unfollowAsync(targetId); } catch { apply(previous); }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`${base} ${sizeClass} ${colorClass} ${className}`}
      >
        {local === 'ACCEPTED' && <Check className="w-3.5 h-3.5" />}
        {label}
      </button>
      {error && (
        <span role="alert" className="mt-1 block max-w-[220px] text-xs font-semibold text-red-600">
          {error}
        </span>
      )}

      <AnimatePresence>
        {sheet !== 'none' && (
          <>
            <motion.div
              className="fixed inset-0 z-40 bg-black/40"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSheet('none')}
            />
            <Dialog
              onClose={() => setSheet('none')}
              label={sheet === 'cancel' ? 'Annuler la demande' : 'Options d’abonnement'}
              className={sheet === 'options'
                ? 'fixed z-50 inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-2xl bg-white dark:bg-zinc-900 p-3 pb-6 shadow-xl'
                : 'fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-white dark:bg-zinc-900 p-5 shadow-xl'}
              initial={{ opacity: 0, y: sheet === 'options' ? 40 : 0, scale: sheet === 'options' ? 1 : 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: sheet === 'options' ? 40 : 0, scale: sheet === 'options' ? 1 : 0.97 }}
            >
              {sheet === 'options' ? (
                <>
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <p className="mb-2 px-2 text-sm font-black text-app-black dark:text-zinc-100">Gérer l’abonnement</p>
                  <button
                    type="button"
                    onClick={() => { dismiss(targetId); setSheet('none'); }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <BellOff className="w-4 h-4" /> Masquer cette suggestion
                  </button>
                  <button
                    type="button"
                    onClick={() => void confirmCancel()}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <UserMinus className="w-4 h-4" /> Se désabonner
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet('none')}
                    className="mt-1 w-full rounded-xl bg-zinc-100 dark:bg-zinc-800 px-3 py-3 text-sm font-bold cursor-pointer"
                  >
                    Annuler
                  </button>
                </>
              ) : (
                <>
                  <h2 className="text-base font-black text-app-black dark:text-zinc-100">Annuler la demande ?</h2>
                  <p className="mt-1 text-sm text-zinc-500">Votre demande d’abonnement sera supprimée.</p>
                  <div className="mt-5 flex gap-2">
                    <button type="button" onClick={() => setSheet('none')} className="flex-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 py-2.5 text-sm font-bold cursor-pointer">Garder</button>
                    <button type="button" onClick={() => void confirmCancel()} className="flex-1 rounded-lg bg-red-500 py-2.5 text-sm font-bold text-white cursor-pointer">Ne plus demander</button>
                  </div>
                </>
              )}
            </Dialog>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
