import { iso6393 } from 'iso-639-3';

export interface LanguageOption {
  value: string;
  label: string;
  native?: string;
}

/** Libellés exacts attendus dans l'interface, même quand Intl les traduit autrement. */
const LABEL_OVERRIDES: Record<string, string> = {
  twi: 'Twi',
  mos: 'Moore',
  ful: 'Peul',
};

/** Langues absentes d'ISO 639-3 (macrolangues / noms d'usage). */
const EXTRA_LANGUAGES: LanguageOption[] = [
  { value: 'Bamiléké', label: 'Bamiléké', native: 'Bamileke' },
  { value: 'Créole antillais', label: 'Créole antillais', native: 'Antillean Creole' },
];

const displayNames = new Intl.DisplayNames(['fr'], { type: 'language' });

function frenchLabel(code: string, englishName: string): string {
  if (LABEL_OVERRIDES[code]) return LABEL_OVERRIDES[code]!;
  try {
    const translated = displayNames.of(code);
    if (translated && translated !== code) {
      return translated.charAt(0).toUpperCase() + translated.slice(1);
    }
  } catch {
    // Code non reconnu par Intl : on garde le nom d'origine.
  }
  return englishName;
}

/** Toutes les langues vivantes ISO 639-3, affichées en français (7 000+). */
export function getAllLanguageOptions(): LanguageOption[] {
  const seen = new Set<string>();
  const options: LanguageOption[] = [];
  for (const language of iso6393) {
    if (language.type !== 'living') continue;
    const label = frenchLabel(language.iso6391 || language.iso6393, language.name);
    if (seen.has(label)) continue;
    seen.add(label);
    options.push({ value: label, label, native: language.name });
  }
  for (const extra of EXTRA_LANGUAGES) {
    if (!seen.has(extra.value)) {
      seen.add(extra.value);
      options.push(extra);
    }
  }
  return options.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
}

/** Langues populaires épinglées en haut de la liste. */
export const POPULAR_LANGUAGES: LanguageOption[] = [
  'Français',
  'Anglais',
  'Espagnol',
  'Arabe',
  'Portugais',
  'Allemand',
  'Italien',
  'Néerlandais',
  'Wolof',
  'Bambara',
  'Soninké',
  'Peul',
  'Yoruba',
  'Igbo',
  'Haoussa',
  'Twi',
  'Éwé',
  'Lingala',
  'Moore',
  'Bamiléké',
  'Swahili',
  'Zoulou',
  'Créole haïtien',
  'Créole antillais',
].map((label) => ({ value: label, label }));
