import { useCallback, useEffect, useState, type FC } from 'react';
import { useActionState } from '@/src/hooks/useActionState';
import { apiErrorMessage } from '@/src/lib/apiErrors';
import { formatShareExpiry } from '@/src/lib/shareLinkDates';
import {
  mapShareLinksService,
  type MapShareLinkSummary,
} from '@/src/services/mapShareLinksService';

interface Props {
  onBack?: () => void;
}

type LinkStatus = 'actif' | 'révoqué' | 'expiré';

const statusOf = (link: MapShareLinkSummary, locallyRevoked: boolean): LinkStatus => {
  if (link.revokedAt || locallyRevoked) return 'révoqué';
  if (new Date(link.expiresAt).getTime() <= Date.now()) return 'expiré';
  return 'actif';
};

/** Liste des liens du propriétaire : relecture après révocation, jamais de faux succès. */
export const MyShareLinks: FC<Props> = ({ onBack }) => {
  const { busy, errors, run, setError } = useActionState();
  const [links, setLinks] = useState<MapShareLinkSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [revokedIds, setRevokedIds] = useState<ReadonlySet<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLinks(await mapShareLinksService.list());
      setError('load', null);
    } catch (err) {
      setError('load', apiErrorMessage(err, 'Impossible de charger tes liens privés.'));
    } finally {
      setLoading(false);
    }
  }, [setError]);

  useEffect(() => { void load(); }, [load]);

  const revoke = async (id: string) => {
    const ok = await run(`revoke:${id}`, async () => {
      await mapShareLinksService.revoke(id);
      await load();
    }, 'La révocation a échoué. Vérifie l’état du lien.');
    if (ok) setRevokedIds((current) => new Set(current).add(id));
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-black">Mes liens privés</h2>
        {onBack && (
          <button type="button" onClick={onBack} className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white">
            Retour
          </button>
        )}
      </div>

      {loading && <p className="mt-4 text-xs text-zinc-500">Chargement des liens…</p>}
      {errors.load && <p role="alert" className="mt-4 text-xs font-bold text-red-600">{errors.load}</p>}
      {!loading && !errors.load && links.length === 0 && (
        <p className="mt-4 text-xs text-zinc-500">Aucun lien privé pour l’instant.</p>
      )}

      <ul className="mt-2 space-y-2">
        {links.map((link) => {
          const status = statusOf(link, revokedIds.has(link.id));
          const errorKey = `revoke:${link.id}`;
          return (
            <li key={link.id} className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <p className="text-sm font-bold select-text">{link.note?.trim() || 'Sans mot'}</p>
              <p className="mt-0.5 text-xs text-zinc-500">Expire le {formatShareExpiry(link.expiresAt)}</p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className={`text-xs font-black ${status === 'actif' ? '' : 'text-zinc-500'}`}>{status}</span>
                {status === 'actif' && (
                  <button
                    type="button"
                    disabled={Boolean(busy[errorKey])}
                    onClick={() => void revoke(link.id)}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-bold transition-colors hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  >
                    {busy[errorKey] ? 'Révocation…' : 'Révoquer'}
                  </button>
                )}
              </div>
              {errors[errorKey] && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors[errorKey]}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
};
