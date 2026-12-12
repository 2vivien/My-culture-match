import type { FC } from 'react';
import { Info } from 'lucide-react';

interface Props {
  country?: string | null;
  region?: string | null;
  city?: string | null;
}

const HINT = 'Résidence détectée automatiquement via votre connexion lors de l’inscription — non modifiable.';

/** « JP » -> « Japon » pour afficher le nom entier du pays. */
const countryName = (value?: string | null): string | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (trimmed.length !== 2) return trimmed;
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(trimmed.toUpperCase()) ?? trimmed;
  } catch {
    return trimmed;
  }
};

/**
 * Résidence en lecture seule (détection IP à l'inscription, jamais saisie) :
 * affichée dans « Modifier le profil », aucun champ éditable. Le survol
 * (title + icône d'aide) explique qu'elle est automatique et non modifiable.
 */
export const ProfileResidenceReadonly: FC<Props> = ({ country, region, city }) => {
  const parts = [city?.trim(), region?.trim(), countryName(country)].filter((v): v is string => Boolean(v));
  return (
    <div className="space-y-1.5 pt-2" title={HINT}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-zinc-500">
        Résidence
        <span title={HINT} aria-label={HINT} className="inline-flex cursor-help text-zinc-400">
          <Info className="h-3.5 w-3.5" />
        </span>
      </p>
      <p className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-sm font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-100">
        {parts.length > 0 ? parts.join(' · ') : 'Non détectée'}
      </p>
    </div>
  );
};
