import { describe, expect, it } from 'vitest';
import { assertAppealTransition, canResolveAppeal } from '../../../src/modules/safety/appeal.transitions';
import { APPEAL_DECISIONS, listAppealsQuerySchema, resolveAppealSchema } from '../../../src/modules/safety/safety.schemas';

function errorOf(fn: () => void) {
  try { fn(); return null; } catch (error) { return error as { status: number; code: string }; }
}

describe('machine à états des appels de modération', () => {
  it('n autorise que deux décisions terminales', () => {
    expect(APPEAL_DECISIONS).toEqual(['upheld', 'overturned']);
  });

  it.each(APPEAL_DECISIONS)('autorise la transition open -> %s', (decision) => {
    expect(canResolveAppeal('open')).toBe(true);
    expect(errorOf(() => assertAppealTransition('open', decision))).toBeNull();
  });

  it.each(['upheld', 'overturned', 'resolved', 'dismissed'])('refuse une transition depuis %s', (status) => {
    expect(canResolveAppeal(status)).toBe(false);
    expect(errorOf(() => assertAppealTransition(status, 'upheld'))).toMatchObject({
      status: 409,
      code: 'APPEAL_ALREADY_RESOLVED',
    });
  });

  it('refuse une décision hors enum depuis open', () => {
    expect(errorOf(() => assertAppealTransition('open', 'dismissed' as never))).toMatchObject({
      status: 409,
      code: 'APPEAL_ALREADY_RESOLVED',
    });
  });
});

describe('contrat HTTP des appels admin', () => {
  it('valide la décision et le motif', () => {
    expect(resolveAppealSchema.safeParse({ decision: 'upheld' }).success).toBe(true);
    expect(resolveAppealSchema.safeParse({ decision: 'upheld', resolution: 'preuve fournie' }).success).toBe(true);
    expect(resolveAppealSchema.safeParse({ decision: 'dismissed' }).success).toBe(false);
    expect(resolveAppealSchema.safeParse({ decision: 'upheld', extra: 'x' }).success).toBe(false);
  });

  it('borne la pagination et le filtre de statut comme les autres listes admin', () => {
    expect(listAppealsQuerySchema.parse({}).limit).toBe(20);
    expect(listAppealsQuerySchema.safeParse({ limit: 51 }).success).toBe(false);
    expect(listAppealsQuerySchema.safeParse({ status: 'open' }).success).toBe(true);
    expect(listAppealsQuerySchema.safeParse({ status: 'unknown' }).success).toBe(false);
  });
});
