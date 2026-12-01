/** Logique pure de l'écran « Mes données » (export et suppression de compte) : testable sans navigateur. */

/** Phrase exigée par DELETE /api/users/me (même règle que le backend : espaces et casse ignorés). */
export const DELETE_CONFIRMATION = 'SUPPRIMER MON COMPTE';

export function isDeleteConfirmationTyped(input: string): boolean {
  return input.trim().toUpperCase() === DELETE_CONFIRMATION;
}

/** Code OTP : 6 chiffres exactement (espaces tolérés à la saisie). */
export function normalizeOtp(input: string): string {
  return input.replace(/\s+/g, '');
}

export function isOtpComplete(input: string): boolean {
  return /^\d{6}$/.test(normalizeOtp(input));
}

export function canSubmitDeletion(otp: string, confirmation: string): boolean {
  return isOtpComplete(otp) && isDeleteConfirmationTyped(confirmation);
}

/** Nom du fichier d'export : my-culture-match-donnees-AAAA-MM-JJ.json (date UTC). */
export function exportFilename(now: Date): string {
  return `my-culture-match-donnees-${now.toISOString().slice(0, 10)}.json`;
}

/** Message lisible pour les codes d'erreur renvoyés par les routes de compte. */
export function accountErrorMessage(code: string | undefined, fallback: string): string {
  switch (code) {
    case 'RATE_LIMITED':
      return 'Trop de tentatives. Réessaie dans une heure.';
    case 'INVALID_OTP':
      return 'Code invalide ou expiré. Demande un nouveau code.';
    case 'OTP_REQUIRED':
      return 'Saisis le code reçu par email.';
    case 'DELETE_CONFIRMATION_REQUIRED':
      return `Recopie exactement « ${DELETE_CONFIRMATION} ».`;
    case 'NO_EMAIL':
      return 'Aucun email n’est associé à ce compte : contacte le support.';
    default:
      return fallback;
  }
}
