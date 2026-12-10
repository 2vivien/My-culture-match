import { describe, expect, it } from 'vitest';
import {
  RELATIONSHIP_STATUS_OPTIONS,
  relationshipStatusLabel,
} from '../../../../myculturematch-web/src/lib/relationship-status';

describe('options Situation amoureuse', () => {
  it('propose exactement les 11 situations officielles', () => {
    expect(RELATIONSHIP_STATUS_OPTIONS.map((option) => option.id)).toEqual([
      'celibataire', 'en_couple', 'fiance', 'marie', 'union_civile', 'concubinage',
      'union_libre', 'complique', 'separe', 'divorce', 'veuf',
    ]);
    expect(relationshipStatusLabel('veuf')).toBe('Veuf / Veuve');
    expect(relationshipStatusLabel('Stable')).toBe('Stable');
  });
});
