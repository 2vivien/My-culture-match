import { describe, expect, it } from 'vitest';
import {
  selectMessageMediaKey,
  type MessageMediaAsset,
} from '../../../src/modules/messages/media-validation';
import { AppError } from '../../../src/shared/utils/AppError';

const OWNER = 'user-owner';
const OTHER = 'user-other';

function asset(overrides: Partial<MessageMediaAsset> = {}): MessageMediaAsset {
  return {
    userId: OWNER,
    objectKey: 'post/user-owner/1-photo.jpg',
    mainKey: 'post/user-owner/1-photo-main.webp',
    contentType: 'image/jpeg',
    size: 1024,
    purpose: 'post',
    status: 'done',
    ...overrides,
  };
}

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof AppError) return error.code;
    throw error;
  }
  throw new Error('Aucune erreur levée');
}

describe('#301 — validation des pièces jointes de message', () => {
  it('renvoie la variante principale pour une image finalisée', () => {
    expect(selectMessageMediaKey(OWNER, 'image', asset())).toBe(
      'post/user-owner/1-photo-main.webp',
    );
  });

  it('renvoie l’objet original pour un fichier', () => {
    expect(
      selectMessageMediaKey(OWNER, 'file', asset({ objectKey: 'file/u/1-doc.pdf', mainKey: null })),
    ).toBe('file/u/1-doc.pdf');
  });

  it('refuse le média d’un autre compte', () => {
    expect(codeOf(() => selectMessageMediaKey(OWNER, 'image', asset({ userId: OTHER })))).toBe(
      'MEDIA_FORBIDDEN',
    );
  });

  it('refuse un upload non finalisé', () => {
    expect(codeOf(() => selectMessageMediaKey(OWNER, 'image', asset({ status: 'processing' })))).toBe(
      'MEDIA_NOT_READY',
    );
  });

  it('refuse un type MIME qui ne correspond pas au message', () => {
    expect(
      codeOf(() => selectMessageMediaKey(OWNER, 'voice', asset({ contentType: 'image/jpeg' }))),
    ).toBe('MEDIA_TYPE_MISMATCH');
  });

  it('refuse une taille nulle, absente ou supérieure au plafond', () => {
    expect(codeOf(() => selectMessageMediaKey(OWNER, 'image', asset({ size: 0 })))).toBe(
      'MEDIA_SIZE_INVALID',
    );
    expect(codeOf(() => selectMessageMediaKey(OWNER, 'image', asset({ size: Number.NaN })))).toBe(
      'MEDIA_SIZE_INVALID',
    );
    expect(codeOf(() => selectMessageMediaKey(OWNER, 'image', asset({ size: 11 * 1024 * 1024 })))).toBe(
      'MEDIA_SIZE_INVALID',
    );
  });

  it('refuse une clé d’objet fabriquée (traversée ou absolue)', () => {
    expect(
      codeOf(() =>
        selectMessageMediaKey(OWNER, 'file', asset({ objectKey: '../secret', mainKey: null, purpose: 'file' })),
      ),
    ).toBe('MEDIA_INVALID');
    expect(
      codeOf(() =>
        selectMessageMediaKey(OWNER, 'file', asset({ objectKey: '/etc/passwd', mainKey: null, purpose: 'file' })),
      ),
    ).toBe('MEDIA_INVALID');
  });
});
