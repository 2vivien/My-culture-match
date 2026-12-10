import { AppError } from '../../shared/utils/AppError';
import { maxBytesFor } from '../uploads/file-validation';

export type MessageMediaType = 'image' | 'voice' | 'file';

/**
 * Types MIME réellement acceptés par type de message. Le type est celui
 * enregistré par le worker de traitement après vérification de la signature
 * du fichier stocké — jamais la valeur déclarée par le client.
 */
export const MESSAGE_MEDIA_TYPES: Record<MessageMediaType, readonly string[]> = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic'],
  voice: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  file: [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'video/mp4',
    'video/quicktime',
    'video/webm',
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
  ],
};

/** Métadonnées d'un média traité (`media:done:<uploadId>`). */
export interface MessageMediaAsset {
  userId: string;
  objectKey: string;
  mainKey: string | null;
  contentType: string;
  size: number;
  purpose: string;
  status: string;
}

/**
 * Valide un asset finalisé pour un message et renvoie la clé d'objet à
 * exposer. Fonction pure : aucune I/O, donc testable sans base ni Redis.
 * L'appelant reste responsable de vérifier l'existence de l'objet stocké.
 */
export function selectMessageMediaKey(
  userId: string,
  type: MessageMediaType,
  asset: MessageMediaAsset,
): string {
  if (asset.status !== 'done') {
    throw AppError.badRequest('Traitement du média non terminé', 'MEDIA_NOT_READY');
  }
  if (asset.userId !== userId) {
    throw AppError.forbidden('Ce média ne vous appartient pas', 'MEDIA_FORBIDDEN');
  }

  const allowed = MESSAGE_MEDIA_TYPES[type];
  if (!allowed.includes(asset.contentType)) {
    throw AppError.badRequest('Le type du média ne correspond pas au message', 'MEDIA_TYPE_MISMATCH');
  }

  const maxBytes = maxBytesFor(asset.contentType, 'file');
  if (maxBytes === 0 || !Number.isFinite(asset.size) || asset.size <= 0 || asset.size > maxBytes) {
    throw AppError.badRequest('Taille de média invalide', 'MEDIA_SIZE_INVALID');
  }

  const objectKey = type === 'image' && asset.mainKey ? asset.mainKey : asset.objectKey;
  if (!objectKey || objectKey.startsWith('/') || objectKey.includes('..')) {
    throw AppError.badRequest('Média invalide', 'MEDIA_INVALID');
  }
  return objectKey;
}
