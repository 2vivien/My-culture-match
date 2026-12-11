import { useRef, useState, type FC } from 'react';
import { Link2 } from 'lucide-react';
import { useActionState } from '@/src/hooks/useActionState';
import { formatShareExpiry } from '@/src/lib/shareLinkDates';
import {
  mapShareLinksService,
  SHARE_LINK_DEFAULT_DURATION_MINUTES,
  SHARE_LINK_DURATION_OPTIONS,
  SHARE_LINK_NOTE_MAX,
} from '@/src/services/mapShareLinksService';

interface Props {
  /** Coordonnées du point affiché/choisi : jamais de récupération GPS automatique ici. */
  point: { lat: number; lon: number };
  onCreated?: () => void;
}

const WARNING =
  'Quiconque possède ce lien peut voir ce point jusqu’à son expiration, même sans compte. Transmets-le uniquement à la personne choisie.';

/** Création d'un lien indépendant du check-in : point figé, token affiché une seule fois. */
export const ShareLinkCreatePanel: FC<Props> = ({ point, onCreated }) => {
  const { busy, errors, run, setError } = useActionState();
  const [open, setOpen] = useState(false);
  const [duration, setDuration] = useState<number>(SHARE_LINK_DEFAULT_DURATION_MINUTES);
  const [note, setNote] = useState('');
  const [created, setCreated] = useState<{ url: string; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const urlRef = useRef<HTMLParagraphElement>(null);

  const selectUrl = () => {
    const node = urlRef.current;
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  };

  const copy = async () => {
    if (!created) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(created.url);
      setCopied(true);
      setManualCopy(false);
    } catch {
      // Fallback : le texte reste visible et est sélectionné pour une copie manuelle.
      setManualCopy(true);
      selectUrl();
    }
  };

  const create = async () => {
    await run('shareCreate', async () => {
      const result = await mapShareLinksService.create({
        latitude: point.lat,
        longitude: point.lon,
        note: note.trim() ? note.trim() : null,
        durationMinutes: duration,
      });
      // Le token brut n'est conservé que dans cet état local, jamais en stockage persistant.
      setCreated({ url: `${window.location.origin}/partage/${result.token}`, expiresAt: result.expiresAt });
      setCopied(false);
      setManualCopy(false);
      onCreated?.();
    }, 'La création du lien a échoué. Réessaie.');
  };

  const closeAndForget = () => {
    setCreated(null);
    setCopied(false);
    setManualCopy(false);
    setNote('');
    setOpen(false);
    setError('shareCreate', null);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-bold transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
      >
        <Link2 className="h-4 w-4" aria-hidden="true" />
        Créer un lien privé
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-black">Lien privé</h3>
          <p className="mt-0.5 text-xs text-zinc-500 select-text">
            Point figé : {point.lat}, {point.lon}
          </p>
        </div>
        <button type="button" onClick={closeAndForget} className="text-xs font-bold text-zinc-500 hover:text-app-black dark:hover:text-white">
          Fermer
        </button>
      </div>

      <p role="note" className="mt-3 rounded-lg bg-zinc-100 p-2.5 text-xs leading-5 dark:bg-zinc-900">
        {WARNING}
      </p>

      {!created ? (
        <>
          <p className="mt-3 text-xs font-black">Durée de validité</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Durée du lien privé">
            {SHARE_LINK_DURATION_OPTIONS.map((option) => (
              <button
                key={option.minutes}
                type="button"
                role="radio"
                aria-checked={duration === option.minutes}
                onClick={() => setDuration(option.minutes)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                  duration === option.minutes
                    ? 'border-zinc-950 bg-zinc-100 dark:border-white dark:bg-zinc-800'
                    : 'border-zinc-200 dark:border-zinc-700'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <label htmlFor="share-link-note" className="mt-3 block text-xs font-black">Mot joint (facultatif)</label>
          <textarea
            id="share-link-note"
            maxLength={SHARE_LINK_NOTE_MAX}
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Un mot pour la personne…"
            className="mt-1.5 w-full resize-none rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-sm outline-none dark:border-zinc-700 dark:bg-zinc-900"
          />
          <p className="mt-0.5 text-right text-[11px] text-zinc-400">{note.length}/{SHARE_LINK_NOTE_MAX}</p>

          <button
            type="button"
            disabled={busy.shareCreate}
            onClick={() => void create()}
            className="mt-2 w-full rounded-lg bg-zinc-950 py-2.5 text-xs font-black text-white transition-colors hover:bg-zinc-800 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            {busy.shareCreate ? 'Création…' : 'Créer le lien'}
          </button>
          {errors.shareCreate && <p role="alert" className="mt-2 text-xs font-bold text-red-600">{errors.shareCreate}</p>}
        </>
      ) : (
        <div className="mt-3">
          <p className="text-xs font-black">Lien créé — copie-le maintenant, il ne sera plus jamais réaffiché.</p>
          <p ref={urlRef} className="mt-2 select-text break-all rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-900">
            {created.url}
          </p>
          <button
            type="button"
            onClick={() => void copy()}
            className="mt-2 inline-flex items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 text-xs font-bold transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <Link2 className="h-4 w-4" aria-hidden="true" />
            Copier
          </button>
          {copied && <p className="mt-2 text-xs font-bold">Copié.</p>}
          {manualCopy && <p className="mt-2 text-xs text-zinc-500">Copie manuelle : le texte est sélectionné, copie-le avec ton navigateur.</p>}
          <p className="mt-2 text-[11px] text-zinc-500">Expire le {formatShareExpiry(created.expiresAt)}.</p>
        </div>
      )}
    </div>
  );
};
