import { describe, expect, it } from 'vitest';
// Logique pure du front (aucun DOM) : testée ici car le web n'a pas de runner unitaire.
import {
  DELETE_CONFIRMATION,
  accountErrorMessage,
  canSubmitDeletion,
  exportFilename,
  isDeleteConfirmationTyped,
  isOtpComplete,
  normalizeOtp,
} from '../../../../myculturematch-web/src/lib/accountData';
import { DELETE_CONFIRMATION as SERVER_CONFIRMATION, isDeleteConfirmed } from '../../../src/modules/users/account.export';

describe('écran Mes données — suppression de compte', () => {
  it('utilise la même phrase de confirmation que le serveur', () => {
    expect(DELETE_CONFIRMATION).toBe(SERVER_CONFIRMATION);
  });

  it('accepte la phrase sans tenir compte de la casse ni des espaces, comme le serveur', () => {
    for (const input of ['SUPPRIMER MON COMPTE', '  supprimer mon compte ', 'Supprimer Mon Compte']) {
      expect(isDeleteConfirmationTyped(input)).toBe(true);
      expect(isDeleteConfirmed(input)).toBe(true);
    }
    for (const input of ['', 'SUPPRIMER', 'supprimer mon compte stp', 'oui']) {
      expect(isDeleteConfirmationTyped(input)).toBe(false);
    }
  });

  it('exige un code à 6 chiffres, espaces tolérés', () => {
    expect(isOtpComplete('123456')).toBe(true);
    expect(isOtpComplete('123 456')).toBe(true);
    expect(normalizeOtp(' 12 34 56 ')).toBe('123456');
    for (const bad of ['', '12345', '1234567', 'abcdef', '12a456']) expect(isOtpComplete(bad)).toBe(false);
  });

  it('ne permet de valider qu’avec un code complet ET la phrase exacte', () => {
    expect(canSubmitDeletion('123456', 'SUPPRIMER MON COMPTE')).toBe(true);
    expect(canSubmitDeletion('12345', 'SUPPRIMER MON COMPTE')).toBe(false);
    expect(canSubmitDeletion('123456', 'supprimer')).toBe(false);
  });
});

describe('écran Mes données — export et erreurs', () => {
  it('nomme le fichier avec la date UTC', () => {
    expect(exportFilename(new Date('2026-11-30T23:30:00Z'))).toBe('my-culture-match-donnees-2026-11-30.json');
  });

  it('traduit les codes d’erreur des routes de compte, sinon garde le message reçu', () => {
    expect(accountErrorMessage('RATE_LIMITED', 'x')).toMatch(/Trop de tentatives/);
    expect(accountErrorMessage('INVALID_OTP', 'x')).toMatch(/Code invalide/);
    expect(accountErrorMessage('DELETE_CONFIRMATION_REQUIRED', 'x')).toContain(DELETE_CONFIRMATION);
    expect(accountErrorMessage('AUTRE', 'message serveur')).toBe('message serveur');
    expect(accountErrorMessage(undefined, 'repli')).toBe('repli');
  });
});
