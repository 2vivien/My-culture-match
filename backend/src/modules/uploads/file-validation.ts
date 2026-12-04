import { MIME_WHITELIST } from './uploads.schemas';

/** Plafond spécifique aux avatars, appliqué en plus du plafond du type MIME. */
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** Octets nécessaires pour reconnaître les formats acceptés (RIFF/WAVE inclus). */
export const MAGIC_HEAD_BYTES = 64;

/** Taille maximale autorisée pour un couple type/purpose. */
export function maxBytesFor(contentType: string, purpose: string): number {
  const mime = MIME_WHITELIST[contentType];
  if (!mime) return 0;
  return purpose === 'avatar' ? Math.min(mime.maxBytes, AVATAR_MAX_BYTES) : mime.maxBytes;
}

/**
 * Vérifie la signature réelle du fichier, indépendamment du Content-Type
 * annoncé par le client ou stocké dans le ticket d'upload.
 */
export function matchesDeclaredType(contentType: string, head: Buffer): boolean {
  const b = head;
  if (b.length < 4) return false;
  const ascii = (start: number, end: number) => b.toString('ascii', start, end);

  switch (contentType) {
    case 'image/jpeg':
      return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
    case 'image/png':
      return b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/webp':
      return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
    case 'image/gif':
      return ascii(0, 3) === 'GIF' && (ascii(3, 6) === '87a' || ascii(3, 6) === '89a');
    case 'image/heic':
    case 'video/mp4':
    case 'video/quicktime':
      return ascii(4, 8) === 'ftyp';
    case 'video/webm':
      return b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
    case 'audio/mpeg':
      return ascii(0, 3) === 'ID3' || (b[0] === 0xff && ((b[1] ?? 0) & 0xe0) === 0xe0);
    case 'audio/wav':
      return ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WAVE';
    case 'audio/ogg':
      return ascii(0, 4) === 'OggS';
    default:
      return false;
  }
}
