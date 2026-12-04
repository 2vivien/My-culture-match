import { describe, expect, it } from 'vitest';
import { matchesDeclaredType, maxBytesFor, AVATAR_MAX_BYTES } from '../../../src/modules/uploads/file-validation';

const ascii = (value: string, size = 64) => Buffer.concat([Buffer.from(value, 'ascii'), Buffer.alloc(size - value.length)]);

describe('matchesDeclaredType — signature réelle du fichier', () => {
  it.each([
    ['image/png', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    ['image/jpeg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16])],
    ['image/webp', ascii('RIFF\x00\x00\x00\x00WEBP')],
    ['image/gif', ascii('GIF89a')],
    ['image/heic', ascii('\x00\x00\x00\x18ftypheic')],
    ['video/mp4', ascii('\x00\x00\x00\x18ftypisom')],
    ['video/webm', Buffer.from([0x1a, 0x45, 0xdf, 0xa3])],
    ['audio/mpeg', ascii('ID3')],
    ['audio/wav', ascii('RIFF\x00\x00\x00\x00WAVE')],
    ['audio/ogg', ascii('OggS')],
  ])('accepte la signature de %s', (contentType, head) => {
    expect(matchesDeclaredType(contentType, head)).toBe(true);
  });

  it('refuse un contenu JPEG annoncé comme PNG', () => {
    expect(matchesDeclaredType('image/png', Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe(false);
  });

  it('refuse un contenu HTML annoncé comme image', () => {
    expect(matchesDeclaredType('image/jpeg', ascii('<script>alert(1)</script>'))).toBe(false);
  });

  it('refuse RIFF sans chunk WEBP/WAVE et un en-tête trop court', () => {
    expect(matchesDeclaredType('image/webp', ascii('RIFF\x00\x00\x00\x00JUNK'))).toBe(false);
    expect(matchesDeclaredType('image/png', Buffer.from([0x89, 0x50]))).toBe(false);
  });

  it('refuse un type non whitelisté', () => {
    expect(matchesDeclaredType('application/x-msdownload', ascii('MZ'))).toBe(false);
    expect(maxBytesFor('application/x-msdownload', 'file')).toBe(0);
  });
});

describe('maxBytesFor — plafonds réels', () => {
  it('applique le plafond avatar même pour un type autorisé plus grand', () => {
    expect(maxBytesFor('image/png', 'avatar')).toBe(AVATAR_MAX_BYTES);
    expect(maxBytesFor('image/png', 'post')).toBe(10 * 1024 * 1024);
  });

  it('garde le plafond vidéo pour une finalité non avatar', () => {
    expect(maxBytesFor('video/mp4', 'story')).toBe(100 * 1024 * 1024);
  });
});
