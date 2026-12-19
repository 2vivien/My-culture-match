/**
 * Logique pure des tribus privées et des flairs (sans dépendance React ni alias `@/`),
 * pour pouvoir être testée depuis backend/tests/unit/ par import relatif.
 */

export type TribeVisibility = 'public' | 'private';

/** Rôles renvoyés par l'API pour le lecteur courant (null = non membre). */
export type TribeRole = 'owner' | 'moderator' | 'member' | null;

export type JoinActionKind = 'join' | 'request' | 'cancel-request' | 'leave' | 'owner';

export interface JoinAction {
  kind: JoinActionKind;
  label: string;
  /** Texte d'aide (aria-label / title) plus explicite que le libellé. */
  hint: string;
  /** 'primary' = action d'adhésion, 'secondary' = retrait / annulation. */
  tone: 'primary' | 'secondary';
  /** Le propriétaire ne peut pas quitter sa tribu (le backend renvoie 400). */
  disabled: boolean;
}

export interface MembershipState {
  visibility: TribeVisibility;
  joined: boolean;
  requestPending: boolean;
  role: TribeRole;
}

/** Action d'adhésion à proposer selon l'état réel renvoyé par le serveur. */
export function getJoinAction(state: MembershipState): JoinAction {
  if (state.joined) {
    if (state.role === 'owner') {
      return {
        kind: 'owner',
        label: 'Administrateur',
        hint: 'Vous êtes l’administrateur de cette communauté : vous ne pouvez pas la quitter',
        tone: 'secondary',
        disabled: true,
      };
    }
    return { kind: 'leave', label: 'Quitter', hint: 'Quitter la communauté', tone: 'secondary', disabled: false };
  }
  if (state.visibility === 'private') {
    if (state.requestPending) {
      return {
        kind: 'cancel-request',
        label: 'Demande envoyée — annuler',
        hint: 'Annuler ma demande d’adhésion',
        tone: 'secondary',
        disabled: false,
      };
    }
    return {
      kind: 'request',
      label: 'Demander à rejoindre',
      hint: 'Envoyer une demande d’adhésion aux modérateurs',
      tone: 'primary',
      disabled: false,
    };
  }
  return { kind: 'join', label: 'Rejoindre', hint: 'Rejoindre la communauté', tone: 'primary', disabled: false };
}

/** Message de confirmation après une action d'adhésion (réponse de POST /join). */
export function joinResultMessage(result: { joined: boolean; requested?: boolean }): string {
  if (result.joined) return 'Vous avez rejoint la communauté.';
  if (result.requested) return 'Demande envoyée : un modérateur doit l’approuver.';
  return 'Vous êtes déjà membre de cette communauté.';
}

/** Libellé d'accès affiché dans la carte « À propos ». */
export function visibilityLabel(visibility: TribeVisibility | undefined): string {
  return visibility === 'private' ? 'Privée' : 'Publique';
}

export function canModerate(role: TribeRole | string | null | undefined): boolean {
  return role === 'owner' || role === 'moderator';
}

export function isOwner(role: TribeRole | string | null | undefined): boolean {
  return role === 'owner';
}

/** Vrai si l'erreur API est le refus d'accès à une tribu privée (403 TRIBE_PRIVATE). */
export function isTribePrivateError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  return (err as { code?: unknown }).code === 'TRIBE_PRIVATE';
}

export const TRIBE_PRIVATE_NOTICE = 'Communauté privée : demande à rejoindre pour voir le contenu';

// ── Flairs ───────────────────────────────────────────────────

export const FLAIR_DEFAULT_COLOR = '#e77259';
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function isValidFlairColor(color: unknown): color is string {
  return typeof color === 'string' && HEX_COLOR.test(color);
}

/** Couleur sûre : jamais une valeur serveur non validée dans un style. */
export function safeFlairColor(color: unknown): string {
  return isValidFlairColor(color) ? color : FLAIR_DEFAULT_COLOR;
}

/**
 * Style inline de la pastille de flair : fond plein à la couleur du flair, texte sombre ou clair selon le contraste
 * WCAG (une couleur libre comme le jaune était illisible en texte sur fond blanc).
 */
export function flairBadgeStyle(color: unknown): { color: string; backgroundColor: string; borderColor: string } {
  const c = safeFlairColor(color);
  return { color: readableTextColor(c), backgroundColor: c, borderColor: c };
}

export interface Flair {
  id: string;
  name: string;
  color: string;
}

/** Normalise un flair venant du serveur (null si inutilisable, couleur assainie). */
export function normalizeFlair(raw: unknown): Flair | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { id?: unknown; name?: unknown; color?: unknown };
  if (typeof r.id !== 'string' || !r.id || typeof r.name !== 'string' || !r.name.trim()) return null;
  return { id: r.id, name: r.name, color: safeFlairColor(r.color) };
}

/** Validation du nom d'un flair côté formulaire (schéma backend : 2 à 24 caractères). */
export function validateFlairName(name: string): string | null {
  const n = name.trim();
  if (n.length < 2) return 'Flair : 2 caractères minimum';
  if (n.length > 24) return 'Flair : 24 caractères maximum';
  return null;
}

/** Luminance relative WCAG 2.x d'une couleur `#RRGGBB` (0 = noir, 1 = blanc). */
export function relativeLuminance(hex: string): number {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(1) + 0.0722 * channel(2);
}

function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** Texte lisible (sombre ou clair) sur un fond de la couleur donnée : on retient le meilleur contraste. */
export function readableTextColor(background: unknown): '#111111' | '#FFFFFF' {
  const bg = relativeLuminance(safeFlairColor(background));
  return contrastRatio(bg, relativeLuminance('#111111')) >= contrastRatio(bg, 1) ? '#111111' : '#FFFFFF';
}
