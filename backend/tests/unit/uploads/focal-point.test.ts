import { describe, expect, it } from 'vitest';
import { focalPointSchema, uploadRequestSchema } from '../../../src/modules/uploads/uploads.schemas';

describe('focalPointSchema — cadrage transmis au traitement', () => {
  it('accepte un point focal dans [0, 1]', () => {
    expect(focalPointSchema.safeParse({ x: 0, y: 1 }).success).toBe(true);
    expect(uploadRequestSchema.safeParse({
      contentType: 'image/jpeg', size: 1024, purpose: 'avatar', focalPoint: { x: 0.35, y: 0.7 },
    }).success).toBe(true);
  });

  it('refuse un point hors cadre ou un champ inconnu', () => {
    expect(focalPointSchema.safeParse({ x: 1.2, y: 0.5 }).success).toBe(false);
    expect(focalPointSchema.safeParse({ x: -0.1, y: 0.5 }).success).toBe(false);
    expect(focalPointSchema.safeParse({ x: 0.5, y: 0.5, zoom: 2 }).success).toBe(false);
  });
});
