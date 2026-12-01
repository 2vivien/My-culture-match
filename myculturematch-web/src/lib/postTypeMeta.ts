import {
  BarChart3,
  BookOpen,
  FolderOpen,
  HelpCircle,
  Lightbulb,
  Megaphone,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react';

export interface StructuredPostMeta {
  label: string;
  /** Description courte affichée dans le sélecteur de type. */
  hint: string;
  icon: LucideIcon;
  /** Classes de badge (fond + texte + bordure). */
  badgeClass: string;
  /** Classes d'accent pour la carte (bordure latérale, fond). */
  surfaceClass: string;
}

/**
 * Métadonnées de présentation des types structurés Community V2.
 * Les types historiques (Text, Images, Link) gardent leur rendu existant.
 */
export const STRUCTURED_POST_META: Record<string, StructuredPostMeta> = {
  discussion: {
    label: 'Discussion',
    hint: 'Ouvrir une conversation',
    icon: MessageSquare,
    badgeClass: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20',
    surfaceClass: 'border-l-4 border-l-sky-500 bg-sky-50/60 dark:bg-sky-950/20',
  },
  question: {
    label: 'Question',
    hint: 'Demander à la communauté',
    icon: HelpCircle,
    badgeClass: 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/20',
    surfaceClass: 'border-l-4 border-l-violet-500 bg-violet-50/60 dark:bg-violet-950/20',
  },
  story: {
    label: 'Story',
    hint: 'Partager un récit culturel',
    icon: BookOpen,
    badgeClass: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20',
    surfaceClass: 'border-l-4 border-l-rose-500 bg-rose-50/60 dark:bg-rose-950/20',
  },
  recommendation: {
    label: 'Recommendation',
    hint: 'Recommander une découverte',
    icon: Lightbulb,
    badgeClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20',
    surfaceClass: 'border-l-4 border-l-amber-500 bg-amber-50/60 dark:bg-amber-950/20',
  },
  resource: {
    label: 'Resource',
    hint: 'Partager une ressource utile',
    icon: FolderOpen,
    badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20',
    surfaceClass: 'border-l-4 border-l-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/20',
  },
  announcement: {
    label: 'Announcement',
    hint: 'Informer la communauté',
    icon: Megaphone,
    badgeClass: 'bg-orange-500/10 text-orange-700 dark:text-orange-300 border border-orange-500/20',
    surfaceClass: 'border-l-4 border-l-orange-500 bg-orange-50/60 dark:bg-orange-950/20',
  },
  poll: {
    label: 'Poll',
    hint: 'Sonder la communauté',
    icon: BarChart3,
    badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20',
    surfaceClass: 'border-l-4 border-l-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/20',
  },
};

export function getStructuredPostMeta(type?: string): StructuredPostMeta | undefined {
  return type ? STRUCTURED_POST_META[type] : undefined;
}

export function isStructuredPost(type?: string): boolean {
  return Boolean(getStructuredPostMeta(type));
}
