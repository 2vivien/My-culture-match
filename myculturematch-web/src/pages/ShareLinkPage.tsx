import { useEffect, useState, type FC } from 'react';
import { ExternalLink } from 'lucide-react';
import {
  mapShareLinksService,
  type PublicMapShareLink,
} from '@/src/services/mapShareLinksService';
import { formatShareExpiry, formatShareRemaining } from '@/src/lib/shareLinkDates';

type ShareState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; data: PublicMapShareLink };

const INVALID_LINK_MESSAGE = 'Ce lien est invalide, expiré ou révoqué.';

const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';

/** Ajoute les règles de confidentialité à la page publique uniquement, sans toucher au reste de l'app. */
function usePublicPageHeaders(): void {
  useEffect(() => {
    const tags = [
      { key: 'name', attr: 'referrer', value: 'no-referrer' },
      { key: 'name', attr: 'robots', value: 'noindex, nofollow' },
      { key: 'httpEquiv', attr: 'Cache-Control', value: 'no-store' },
    ].map(({ key, attr, value }) => {
      const meta = document.createElement('meta');
      if (key === 'name') meta.name = attr;
      else meta.httpEquiv = attr;
      meta.content = value;
      document.head.appendChild(meta);
      return meta;
    });
    return () => tags.forEach((tag) => tag.remove());
  }, []);
}

/**
 * Page publique `/partage/:token` : standalone, sans compte, sans sidebar ni nav.
 * Le token ne part que dans l'unique GET vers notre API (aucun embed, script ou analytics tiers).
 */
export const ShareLinkPage: FC<{ token: string }> = ({ token }) => {
  const [state, setState] = useState<ShareState>({ status: 'loading' });
  usePublicPageHeaders();

  useEffect(() => {
    let cancelled = false;
    mapShareLinksService
      .fetchPublic(token)
      .then((data) => { if (!cancelled) setState({ status: 'success', data }); })
      .catch(() => { if (!cancelled) setState({ status: 'error' }); });
    return () => { cancelled = true; };
  }, [token]);

  const openStreetMapUrl = state.status === 'success'
    ? `https://www.openstreetmap.org/?mlat=${state.data.latitude}&mlon=${state.data.longitude}#map=17/${state.data.latitude}/${state.data.longitude}`
    : '';

  return (
    <main className="min-h-dvh w-full bg-[#FEFEFE] px-4 py-10 text-app-black dark:bg-[#0d1117] dark:text-zinc-100">
      <div className="mx-auto w-full max-w-md">
        <p className="text-sm font-black tracking-tight">MyCultureMatch</p>

        {state.status === 'loading' && (
          <div className="mt-8 rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">Chargement du lien…</p>
          </div>
        )}

        {state.status === 'error' && (
          <div className="mt-8 rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
            <h1 className="text-lg font-black">Lien indisponible</h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{INVALID_LINK_MESSAGE}</p>
            <p className="mt-3 text-xs text-zinc-500">Aucune position ni donnée personnelle n’est affichée.</p>
          </div>
        )}

        {state.status === 'success' && (
          <div className="mt-8 rounded-lg border border-zinc-200 p-6 dark:border-zinc-800">
            <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">Point partagé avec vous</p>
            <div className="mt-4 flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-zinc-100 text-xs font-black dark:bg-zinc-800">
                {state.data.owner.avatar
                  ? <img src={state.data.owner.avatar} alt="" className="h-full w-full object-cover" />
                  : initials(state.data.owner.displayName)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-black">{state.data.owner.displayName}</span>
                <span className="block text-xs text-zinc-500">t’a envoyé ce point</span>
              </span>
            </div>

            {state.data.note && (
              <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 select-text">{state.data.note}</p>
            )}

            <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">Coordonnées</p>
              <p className="mt-1 text-sm select-text break-all">
                Latitude : {state.data.latitude} · Longitude : {state.data.longitude}
              </p>
              <a
                href={openStreetMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-bold transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Ouvrir dans OpenStreetMap
              </a>
            </div>

            <p className="mt-5 text-xs text-zinc-500">
              Expire le {formatShareExpiry(state.data.expiresAt)} · {formatShareRemaining(state.data.expiresAt)}
            </p>
            <p className="mt-2 text-[11px] leading-5 text-zinc-500">
              Ce lien peut être transmis : ne le partage pas plus loin que la personne concernée.
            </p>
          </div>
        )}

        <a href="/" className="mt-6 inline-block text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white">
          Retour à l’accueil
        </a>
      </div>
    </main>
  );
};
