import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ bucketExists: vi.fn(async () => true) }));

vi.mock('minio', () => ({
  Client: class {
    bucketExists = h.bucketExists;
  },
}));
vi.mock('../../../src/config/env', () => ({
  env: {
    MINIO_ENDPOINT: 'localhost', MINIO_PORT: 9000, MINIO_USE_SSL: false,
    MINIO_ACCESS_KEY: 'test', MINIO_SECRET_KEY: 'test', MINIO_BUCKET_NAME: 'media-test',
  },
}));

import { checkMinio } from '../../../src/infrastructure/minio';

describe('checkMinio (#368)', () => {
  it('résout quand le bucket requis existe', async () => {
    h.bucketExists.mockResolvedValue(true);
    await expect(checkMinio()).resolves.toBeUndefined();
    expect(h.bucketExists).toHaveBeenCalledWith('media-test');
  });

  it('rejette quand le bucket est absent (readiness dégradée)', async () => {
    h.bucketExists.mockResolvedValue(false);
    await expect(checkMinio()).rejects.toThrow(/bucket média absent/);
  });

  it('propage l’erreur quand le stockage est injoignable', async () => {
    h.bucketExists.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(checkMinio()).rejects.toThrow(/ECONNREFUSED/);
  });
});
